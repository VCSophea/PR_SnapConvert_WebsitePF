"""Telegram alerts for things the operator has to act on.

Each alert has a key; the same key is sent at most once per cooldown. Messages
never contain visitor IPs, file names or file contents.

Send a test message:  python -m src.core.notifier
Send your own:        python -m src.core.notifier "text"
"""

import asyncio
import logging
import sys
from html import escape

import httpx

from src.core.config import Settings, settings
from src.core.store import Store

log = logging.getLogger("notifier")


def card(icon: str, site: str, title: str, *lines: str) -> str:
    """Every message looks the same: what happened on top, details below the line."""
    return "\n".join([f"{icon} <b>{escape(site)} · {title}</b>", "────────────────", *lines])


def row(name: str, value: str) -> str:
    return f"• <b>{name}:</b> {value}"


class Notifier:
    def __init__(self, cfg: Settings, store: Store) -> None:
        self.cfg = cfg
        self.store = store
        self._tasks: set[asyncio.Task] = set()

    @property
    def enabled(self) -> bool:
        return bool(self.cfg.telegram_bot_token and self.cfg.telegram_chat_id)

    def spawn(self, coro) -> None:
        """Run something in the background without delaying the request."""
        task = asyncio.get_running_loop().create_task(coro)
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)

    def alert(self, key: str, text: str) -> None:
        """Queue an alert without delaying the request that caused it."""
        log.warning("ALERT %s: %s", key, text)
        if self.enabled:
            self.spawn(self._send_throttled(key, text))

    async def _send_throttled(self, key: str, text: str) -> None:
        if await self.store.add(f"alert:sent:{key}", self.cfg.alert_cooldown):
            await self.send(text)

    async def send(self, text: str, html: bool = False) -> bool:
        """Plain text is shown as an alert card. HTML text is sent as designed."""
        if not html:
            text = card("🔔", self.cfg.site_name, "Server Alert", escape(text[:3500]))
        payload: dict = {
            "chat_id": self.cfg.telegram_chat_id,
            "text": text,
            "parse_mode": "HTML",
            "disable_web_page_preview": True,
        }
        if self.cfg.telegram_thread_id:
            payload["message_thread_id"] = self.cfg.telegram_thread_id
        url = f"https://api.telegram.org/bot{self.cfg.telegram_bot_token}/sendMessage"
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                res = await client.post(url, json=payload)
        except httpx.HTTPError as exc:
            # Log only the type: the exception text can include the URL, i.e. the token.
            log.error("Telegram alert failed: %s", type(exc).__name__)
            return False
        if res.status_code != 200:
            log.error("Telegram rejected the alert (%s): %s", res.status_code, res.text[:200])
            return False
        return True

    async def drain(self) -> None:
        if self._tasks:
            await asyncio.wait(self._tasks, timeout=5)


async def _send_from_cli(text: str) -> None:
    logging.basicConfig()
    logging.getLogger("httpx").setLevel(logging.WARNING)
    notifier = Notifier(settings, Store())
    if not notifier.enabled:
        raise SystemExit("Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID first.")
    if not await notifier.send(text):
        raise SystemExit(1)
    print("Sent.")


if __name__ == "__main__":
    asyncio.run(_send_from_cli(" ".join(sys.argv[1:]) or "Test: Telegram notifications are working. ✅"))
