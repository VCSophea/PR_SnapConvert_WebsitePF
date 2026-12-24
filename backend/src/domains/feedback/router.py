"""POST /api/feedback: a visitor's message goes straight to Telegram. Nothing is stored here."""

from html import escape
from typing import Annotated, Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field, StringConstraints

from src.core.config import settings
from src.core.exceptions import AppError
from src.core.limits import busy, is_identified, strike, visitor
from src.core.notifier import card, row
from src.core.usage import clock, now

router = APIRouter(prefix="/api", tags=["feedback"])

KINDS = {"problem": "🐞 Problem", "idea": "💡 Idea", "praise": "❤️ Likes it"}
PER_VISITOR = 5  # messages in 10 minutes
PER_MINUTE = 10  # from everybody: Telegram takes about 20 a minute, and the alerts need room too


def text(shortest: int, longest: int):
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=shortest, max_length=longest)]


class Feedback(BaseModel):
    kind: Literal["problem", "idea", "praise"]
    message: text(1, 1000)
    contact: text(0, 100) = ""
    page: str = Field("/", max_length=80, pattern=r"^/[\w/-]*$")
    trap: str = Field("", max_length=200, description="Hidden on the page: only bots fill it in")


@router.post("/feedback")
async def feedback(body: Feedback, request: Request) -> dict:
    store, notifier = request.app.state.store, request.app.state.notifier
    if body.trap:
        await strike(request, "Filling in forms like a bot", 5)
        return {"status": "ok"}  # the bot shouldn't learn that it was noticed
    # Without a real address everybody shares one count, so only the common limit applies.
    if is_identified(request) and await store.incr(f"feedback:{visitor(request)}", 600) > PER_VISITOR:
        await strike(request, "Too much feedback")
        raise AppError("rate_limited", "Too many messages. Wait a few minutes, then try again.", 429)
    if await store.incr("feedback:all", 60) > PER_MINUTE:
        raise busy()

    lines = [row("Type", KINDS[body.kind]), row("Message", f"\n<blockquote>{escape(body.message)}</blockquote>")]
    if body.contact:
        lines.append(row("Reply to", escape(body.contact)))
    lines += [row("Page", body.page), row("Time", clock(now()))]
    # Wait for Telegram: the visitor must not read "sent" about a message that got lost.
    if not notifier.enabled or not await notifier.send(
        card("💬", settings.site_name, "New Feedback", *lines), html=True
    ):
        raise AppError("feedback_failed", "Your message couldn't be sent. Try again in a moment.", 503)
    return {"status": "ok"}
