"""Usage: Telegram messages for conversions, errors and spammers, and a weekly report.

Only totals are stored. No visitor IPs, no file names, no contents.

Send this week's numbers so far:  python -m src.core.usage
"""

import asyncio
import logging
from datetime import datetime, timedelta, timezone
from html import escape
from typing import NamedTuple

from src.core.config import Settings, settings
from src.core.notifier import Notifier, card, row
from src.core.formats import KIND_OF, KINDS
from src.core.store import Store

log = logging.getLogger("usage")
CAMBODIA = timezone(timedelta(hours=7))  # Asia/Phnom_Penh, no daylight saving
KEEP = 16 * 86400  # the report compares two weeks
REPEAT = 600  # the same visitor having the same problem again within this time is one problem


# kind: icon, title for one, title for several, daily total
MESSAGES = {
    "conversion": ("🔄", "New Conversion", "New Conversions", "conversions"),
    "error": ("⚠️", "User Error", "User Errors", "errors"),
    "spam": ("🚨", "Spam Blocked", "Spammers Blocked", "blocked"),
}
PROBLEMS = {
    "invalid_request": "Broken request", "unsupported": "Conversion we don't offer",
    "wrong_type": "File is damaged or has the wrong name", "protected": "File has a password",
    "too_large": "File is too large", "convert_failed": "Document could not be converted",
    "browser_failed": "Visitor's browser could not convert it", "timeout": "Took too long",
    "server_busy": "Our server is full", "server_error": "Bug on our side", "too_many_jobs": "Too many files at once",
    "feedback_failed": "Feedback did not reach Telegram", "spam_blocked": "Blocked for spam",
}


def kind_of(source: str, target: str) -> str:
    """PDF work is its own kind, whichever side the PDF is on, unless it is an Office document."""
    kind = KIND_OF[source]
    return "pdf" if target == "pdf" and kind == "image" else kind


class Event(NamedTuple):
    details: list[str]  # when it gets its own message
    line: str  # when it shares one


def duration(seconds: int) -> str:
    n, unit = (seconds // 3600, "hour") if seconds >= 3600 else (seconds // 60, "minute")
    return f"{n} {unit}{'' if n == 1 else 's'}"


def now() -> datetime:
    return datetime.now(CAMBODIA)


def size(count: int) -> str:
    return f"{count / 1e9:.2f} GB" if count >= 1e9 else f"{count / 1e6:.1f} MB" if count >= 1e5 else f"{count / 1e3:.0f} KB"


def clock(t: datetime) -> str:
    return f"{t.hour % 12 or 12}:{t:%M %p}"


def monday(t: datetime) -> datetime:
    return t - timedelta(days=t.weekday())


class Usage:
    def __init__(self, cfg: Settings, store: Store, notifier: Notifier) -> None:
        self.cfg = cfg
        self.store = store
        self.notifier = notifier
        self._pending: dict[str, list[Event]] = {kind: [] for kind in MESSAGES}
        self._senders: dict[str, asyncio.Task] = {}

    async def _add(self, metric: str, by: int = 1) -> int:
        return await self.store.incr(f"usage:{now():%Y-%m-%d}:{metric}", KEEP, by)

    async def _get(self, day: datetime, metric: str) -> int:
        return int(await self.store.get_json(f"usage:{day:%Y-%m-%d}:{metric}") or 0)

    def converted(self, source: str, target: str, count: int, size_in: int) -> None:
        self.notifier.spawn(self._converted(source, target, count, size_in))

    async def _converted(self, source: str, target: str, count: int, size_in: int) -> None:
        kind = kind_of(source, target)
        for metric, by in (("conversions", count), (f"kind:{kind}", count), (f"pair:{source}>{target}", count), ("bytes", size_in)):
            await self._add(metric, by)
        if self.cfg.notify_conversions and self.notifier.enabled:
            icon, name, _ = KINDS[kind]
            what = f"{source.upper()} → {target.upper()}"
            files = f"{count} files" if count > 1 else "1 file"
            self._queue("conversion", Event(
                [row("Type", f"{icon} {name}"), row("Convert", what), row("Files", f"{files} · {size(size_in)}")],
                f"{icon} <b>{what}</b> · {files} · {size(size_in)}",
            ))

    def visitor_error(self, visitor: str, code: str, source: str = "", target: str = "", reason: str = "") -> None:
        self.notifier.spawn(self._visitor_error(visitor, code, source, target, reason))

    async def _visitor_error(self, visitor: str, code: str, source: str, target: str, reason: str) -> None:
        await self._add("errors")
        # Somebody trying the same thing again is one problem, not ten messages.
        if not await self.store.add(f"usage:error:{visitor}:{code}:{source}", REPEAT):
            return
        if source:
            await self._add(f"failed:{source}>{target}")
        if self.cfg.notify_errors and self.notifier.enabled:
            what = f"{source.upper()} → {target.upper()}" if source else "Not known"
            problem = PROBLEMS.get(code, code.replace("_", " "))
            self._queue("error", Event(
                [row("Convert", what), row("Problem", problem)] + ([row("Detail", escape(reason[:100]))] if reason else []),
                f"<b>{what}</b> · {problem}",
            ))

    def spammer_blocked(self, visitor: str, reason: str, seconds: int) -> None:
        self.notifier.spawn(self._spammer_blocked(visitor, reason, seconds))

    async def _spammer_blocked(self, visitor: str, reason: str, seconds: int) -> None:
        log.warning("Blocked visitor %s for %ss: %s", visitor[:6], seconds, reason)
        await self._add("blocked")
        if self.notifier.enabled:
            who, wait = f"#{visitor[:6].upper()}", duration(seconds)
            self._queue("spam", Event(
                [row("Visitor", who), row("Reason", reason), row("Blocked for", wait)], f"<b>{who}</b> · {reason} · {wait}"
            ))

    def _queue(self, kind: str, event: Event) -> None:
        self._pending[kind].append(event)
        sender = self._senders.get(kind)
        if sender is None or sender.done():
            self._senders[kind] = asyncio.create_task(self._send_pending(kind))

    async def _send_pending(self, kind: str) -> None:
        """Send at once, then group what arrives meanwhile: Telegram allows about 20 messages a minute."""
        gap = self.cfg.conversion_message_gap if kind == "conversion" else self.cfg.error_message_gap
        while self._pending[kind]:
            await self.flush(kind)
            await asyncio.sleep(gap)

    async def flush(self, kind: str) -> None:
        events, self._pending[kind] = self._pending[kind], []
        if not events:
            return
        icon, one, many, total = MESSAGES[kind]
        today = await self._get(now(), total)
        if len(events) == 1:
            title, lines = one, events[0].details
        else:
            title, lines = f"{len(events)} {many}", [f"• {e.line}" for e in events[:10]]
            if len(events) > 10:
                lines.append(f"…and {len(events) - 10} more")
        await self.notifier.send(card(
            icon, self.cfg.site_name, title, *lines, row("Time", f"{clock(now())} · Today: {today:,}")
        ), html=True)

    async def _week(self, days: list[datetime], metric: str) -> int:
        return sum([await self._get(d, metric) for d in days])

    async def report(self, start: datetime, title: str = "Weekly Report") -> str | None:
        """The numbers of the week that starts on this Monday, or None if nothing happened."""
        days = [start + timedelta(days=i) for i in range(7)]
        done = await self._week(days, "conversions")
        before = await self._week([d - timedelta(days=7) for d in days], "conversions")
        errors = await self._week(days, "errors")
        if not done + errors:
            return None

        diff = done - before
        trend = f"{diff:,} more than" if diff > 0 else f"{-diff:,} fewer than" if diff < 0 else "same as"
        lines = [
            row("Week", f"{days[0]:%a} {days[0].day} {days[0]:%b} – {days[6]:%a} {days[6].day} {days[6]:%b %Y}"),
            row("Files converted", f"{done:,} ({trend} the week before)"),
            row("Total size", size(await self._week(days, "bytes"))),
            row("Errors", f"{errors:,}"),
            row("Spammers blocked", f"{await self._week(days, 'blocked'):,}"),
        ]
        top = sorted([(await self._week(days, f"kind:{k}"), name) for k, (_, name, _) in KINDS.items()], reverse=True)
        if top[0][0]:
            lines += ["", "<b>By type</b>", *(f"• {name}: {n:,}" for n, name in top if n)]
        lines += ["", "<b>By day</b>"]
        lines += [f"• {d:%a} {d.day}: {await self._get(d, 'conversions'):,}" for d in days]
        return card("📊", self.cfg.site_name, title, *lines)

    async def report_last_week(self) -> None:
        t = now()
        # Any time on Monday from the set hour, in case the server was asleep at that moment.
        if t.weekday() != 0 or t.hour < self.cfg.usage_report_hour:
            return
        start = t - timedelta(days=7)
        text = await self.report(start)
        # The flag makes one worker send it.
        if text and await self.store.add(f"usage:reported:week:{start:%Y-%m-%d}", 3 * 86400):
            await self.notifier.send(text, html=True)

    async def run(self) -> None:
        while True:
            try:
                await self.report_last_week()
            except Exception:  # a failed report must not stop the next ones
                log.exception("Usage report failed")
            await asyncio.sleep(300)

    async def close(self) -> None:
        await self.notifier.drain()
        for sender in self._senders.values():
            sender.cancel()
        for kind in MESSAGES:
            await self.flush(kind)


async def _main() -> None:
    logging.basicConfig()
    logging.getLogger("httpx").setLevel(logging.WARNING)
    store = Store(settings.redis_url, settings.redis_prefix)
    notifier = Notifier(settings, store)
    text = await Usage(settings, store, notifier).report(monday(now()), "This Week So Far") or "No usage yet this week."
    await store.close()
    print(text)
    if notifier.enabled and not await notifier.send(text, html=True):
        raise SystemExit(1)


if __name__ == "__main__":
    asyncio.run(_main())
