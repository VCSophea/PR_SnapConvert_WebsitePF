import asyncio
from datetime import datetime, timedelta

from src.core import usage as module
from src.core.config import settings
from src.core.notifier import Notifier
from src.core.store import Store
from src.core.usage import CAMBODIA, Usage, monday


def make(**changes):
    cfg = settings.model_copy(update={
        "telegram_bot_token": "t", "telegram_chat_id": "1", "conversion_message_gap": 60, "error_message_gap": 60, **changes,
    })
    store = Store()
    notifier, sent = Notifier(cfg, store), []

    async def send(text, html=False):
        sent.append(text)
        return True

    notifier.send = send
    return Usage(cfg, store, notifier), sent


async def settle():
    for _ in range(30):
        await asyncio.sleep(0)


def test_conversions_share_a_message_when_busy():
    async def scenario():
        usage, sent = make()
        usage.converted("heic", "jpg", 3, 9_400_000)
        await settle()
        assert "New Conversion" in sent[0] and "HEIC → JPG" in sent[0] and "3 files · 9.4 MB" in sent[0] and "Today: 3" in sent[0]
        usage.converted("mov", "mp4", 1, 2_000_000)
        usage.converted("docx", "pdf", 1, 40_000)
        await settle()
        assert len(sent) == 1  # waits, so the group isn't flooded
        await usage.close()
        assert "2 New Conversions" in sent[1] and "MOV → MP4" in sent[1] and "1 file · 40 KB" in sent[1] and "Today: 5" in sent[1]

    asyncio.run(scenario())


def test_messages_can_be_turned_off_but_still_count():
    async def scenario():
        usage, sent = make(notify_conversions=False)
        usage.converted("png", "webp", 1, 1000)
        await settle()
        assert sent == [] and await usage._get(module.now(), "conversions") == 1

    asyncio.run(scenario())


def test_weekly_report_is_sent_once_on_monday(monkeypatch):
    async def scenario():
        usage, sent = make()
        clock = {"t": datetime(2026, 12, 23, 12, tzinfo=CAMBODIA)}  # a Wednesday
        monkeypatch.setattr(module, "now", lambda: clock["t"])
        await usage._converted("jpg", "pdf", 4, 5_000_000)
        await usage._converted("mp4", "mp3", 2, 80_000_000)
        await usage.flush("conversion")
        sent.clear()
        await usage.report_last_week()
        assert sent == []
        clock["t"] = datetime(2026, 12, 28, 0, 59, tzinfo=CAMBODIA)
        await usage.report_last_week()
        assert sent == []
        clock["t"] += timedelta(minutes=2)
        await usage.report_last_week()
        await usage.report_last_week()
        assert len(sent) == 1
        assert "Weekly Report" in sent[0] and "Mon 21 Dec – Sun 27 Dec 2026" in sent[0]
        assert "<b>Files converted:</b> 6 (6 more than" in sent[0] and "• PDF: 4" in sent[0] and "• Video: 2" in sent[0]
        assert "• Wed 23: 6" in sent[0]

    asyncio.run(scenario())


def test_a_week_without_visitors_sends_nothing():
    async def scenario():
        usage, _ = make()
        assert await usage.report(monday(module.now())) is None

    asyncio.run(scenario())
