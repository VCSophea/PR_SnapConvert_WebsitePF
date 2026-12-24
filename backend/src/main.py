"""Application entry point: wiring only. Features live in src/domains."""

import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from src.core.config import settings
from src.core.exceptions import register_handlers
from src.core.limits import Guard
from src.core.notifier import Notifier
from src.core.store import Store
from src.core.usage import Usage
from src.domains.conversions.router import router as conversions
from src.domains.feedback.router import router as feedback
from src.serve import hide_secrets

hide_secrets()  # each worker is a program of its own
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logging.getLogger("httpx").setLevel(logging.WARNING)  # it logs full URLs, Telegram token included


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    def on_store_state(healthy: bool) -> None:
        if healthy:
            app.state.notifier.alert("redis:up", "Redis is reachable again. ✅")
        else:
            app.state.notifier.alert("redis:down", "Redis is unreachable. Running on the in-memory fallback.")

    app.state.store = Store(settings.redis_url, settings.redis_prefix, on_store_state)
    app.state.notifier = Notifier(settings, app.state.store)
    app.state.usage = Usage(settings, app.state.store, app.state.notifier)
    reports = asyncio.create_task(app.state.usage.run()) if app.state.notifier.enabled and settings.is_live else None
    app.state.jobs = asyncio.Semaphore(settings.max_jobs)
    app.state.waiting = 0
    yield
    if reports:
        reports.cancel()
    await app.state.usage.close()
    await app.state.store.close()


app = FastAPI(title=f"{settings.site_name} API", version="1.0.0", lifespan=lifespan,
              openapi_url=None if settings.is_live else "/openapi.json")  # no public /docs on the real server
app.add_middleware(Guard)  # inside CORS, so the website can read its answers
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
    max_age=86400,
)
register_handlers(app)
app.include_router(conversions)
app.include_router(feedback)


@app.get("/api/health")
async def health(request: Request) -> dict:
    store = request.app.state.store
    await store.get_json("health")
    return {"status": "ok", "store": store.backend}
