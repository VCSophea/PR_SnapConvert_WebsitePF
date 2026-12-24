"""Abuse protection: rate limits, blocking spammers, and the "busy" answer."""

import hashlib
import ipaddress
import re
import time
from collections import Counter

from fastapi import Request
from starlette.types import ASGIApp, Receive, Scope, Send

from src.core.config import settings
from src.core.exceptions import AppError, error_response

STRIKE_WINDOW = 600
BLOCK_STEPS = (600, 3600, 86400)  # longer each time the same visitor comes back within a week
MAX_BODY = 16_384  # /api/convert has its own limit
# Nobody opens these by accident: they are how bots look for holes in other people's software.
SCANNER = re.compile(r"/\.(?!well-known)|\.(?:php|aspx?|jsp|cgi|sql|bak|env)\b|/(?:wp-|phpmyadmin|cgi-bin|actuator|vendor/)", re.I)

running: Counter[str] = Counter()  # "slot:visitor" -> jobs in this worker


def _address(request: Request) -> str:
    if settings.render and (ip := request.headers.get("cf-connecting-ip", "").strip()):
        return ip
    hops = settings.trusted_proxy_hops
    if hops > 0:
        chain = [p.strip() for p in ",".join(request.headers.getlist("x-forwarded-for")).split(",") if p.strip()]
        if len(chain) >= hops:
            return chain[-hops]
    return request.client.host if request.client else "unknown"


def client_ip(request: Request) -> str:
    ip = _address(request)
    try:
        addr = ipaddress.ip_address(ip)
    except ValueError:
        return ip
    if addr.version == 6:  # one customer usually owns a whole /64
        return str(ipaddress.ip_network(f"{addr}/64", strict=False))
    return str(addr)


def is_identified(request: Request) -> bool:
    """False when the address is a proxy's own: everybody shares it, so blocking it would block everybody."""
    try:
        return ipaddress.ip_address(_address(request)).is_global
    except ValueError:
        return False


def visitor(request: Request) -> str:
    """An anonymous ID for one visitor; the IP itself is never stored."""
    return hashlib.sha256(client_ip(request).encode()).hexdigest()[:24]


async def rate_limit(request: Request, bucket: str, limit: int) -> None:
    who = visitor(request)
    window = int(time.time() // 60)
    store = request.app.state.store
    if await store.incr(f"rl:{bucket}:{who}:{window}", 70) > limit:
        await strike(request, "Too many requests")
        raise AppError("rate_limited", "Too many requests. Wait a minute, then try again.", 429)
    if bucket == "convert":
        total = await store.incr(f"rl:all:{window}", 70)
        if total == settings.surge_conversions:
            request.app.state.notifier.alert(
                "surge", f"Unusually busy: {total} documents within a minute, from all visitors together."
            )


async def strike(request: Request, reason: str, weight: int = 1) -> None:
    """Count one bad request. Enough of them block the visitor for a while."""
    if not settings.spam_strikes or not is_identified(request):
        return
    who, store = visitor(request), request.app.state.store
    if await store.incr(f"strikes:{who}", STRIKE_WINDOW, weight) < settings.spam_strikes:
        return
    if await store.get_json(f"blocked:{who}"):
        return
    times = await store.incr(f"blocks:{who}", 7 * 86400)
    seconds = BLOCK_STEPS[min(times, len(BLOCK_STEPS)) - 1]
    if await store.add(f"blocked:{who}", seconds):
        await store.reset(f"strikes:{who}", STRIKE_WINDOW)
        request.app.state.usage.spammer_blocked(who, reason, seconds)


def take_slot(request: Request, slot: str, limit: int) -> str | None:
    """Reserve one of a visitor's parallel jobs, so nobody can use up the server alone."""
    if not is_identified(request):
        return None
    key = f"{slot}:{visitor(request)}"
    if running[key] >= limit:
        raise AppError("too_many_jobs", "You have too many files converting. Wait for one to finish.", 429)
    running[key] += 1
    return key


def free_slot(key: str | None) -> None:
    if key:
        running[key] -= 1
        if running[key] <= 0:
            del running[key]


class Guard:
    """Turns blocked visitors, scanners and oversized requests away before any work is done."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        # Uptime checks must always get an answer.
        if scope["type"] != "http" or scope["path"] == "/api/health":
            return await self.app(scope, receive, send)
        request = Request(scope)
        refusal = await self._refuse(request)
        if refusal:
            return await error_response(request, *refusal)(scope, receive, send)
        await self.app(scope, receive, send)

    async def _refuse(self, request: Request) -> tuple[str, str, int] | None:
        if is_identified(request) and await request.app.state.store.get_json(f"blocked:{visitor(request)}"):
            return "spam_blocked", "Too many requests from your network. Try again later.", 403
        if SCANNER.search(request.url.path):
            await strike(request, "Looking for security holes", 10)
            return "not_found", "Not found.", 404
        if request.method == "POST" and request.url.path != "/api/convert":
            length = request.headers.get("content-length", "")
            if not length.isdigit() or int(length) > MAX_BODY:
                await strike(request, "Oversized request", 5)
                return "invalid_request", "This request is too large.", 413
        return None


def busy() -> AppError:
    return AppError("server_busy", "The server is busy. Try again in a few seconds.", 503)
