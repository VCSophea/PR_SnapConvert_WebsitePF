"""POST /api/convert turns one Office document into another format. POST /api/events counts what browsers converted."""

import asyncio
import shutil
import tempfile
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, Query, Request
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from starlette.background import BackgroundTask

from src.core.config import settings
from src.core.exceptions import AppError
from src.core.formats import KIND_OF, can_convert
from src.core.limits import busy, free_slot, rate_limit, take_slot, visitor
from src.domains.conversions import engine

router = APIRouter(prefix="/api", tags=["conversions"])
Format = Annotated[str, Query(pattern=r"^[a-z0-9]{2,5}$")]


async def receive(request: Request, path: Path) -> int:
    """Save the upload, and stop as soon as it goes over the limit, whatever size it claimed."""
    size, limit = 0, settings.max_upload_mb * 1024 * 1024
    with path.open("wb") as f:
        async for chunk in request.stream():
            size += len(chunk)
            if size > limit:
                raise AppError("too_large", f"Files can be up to {settings.max_upload_mb} MB.", 413)
            await asyncio.to_thread(f.write, chunk)
    if not size:
        raise AppError("invalid_request", "The file is empty.")
    return size


@router.post("/convert")
async def convert(request: Request, source: Format, target: Format) -> FileResponse:
    await rate_limit(request, "convert", settings.rate_limit_convert)
    if not can_convert(source, target):
        raise AppError("unsupported", "This conversion isn't supported.")
    state = request.app.state
    if state.waiting >= settings.max_waiting:
        raise busy()
    slot = take_slot(request, "convert", settings.max_visitor_jobs)
    state.waiting += 1
    folder = Path(tempfile.mkdtemp(prefix="convert-"))
    try:
        try:
            async with asyncio.timeout(settings.upload_timeout):
                await receive(request, folder / f"file.{source}")
        except TimeoutError:
            raise AppError("timeout", "The upload took too long.", 408) from None
        async with state.jobs:
            result = await engine.convert(folder, source, target)
    except AppError as error:
        error.source, error.target = source, target
        await asyncio.to_thread(shutil.rmtree, folder, True)
        raise
    except BaseException:
        await asyncio.to_thread(shutil.rmtree, folder, True)
        raise
    finally:
        state.waiting -= 1
        free_slot(slot)
    return FileResponse(
        result, media_type="application/octet-stream", headers={"Cache-Control": "no-store"},
        background=BackgroundTask(shutil.rmtree, folder, True),
    )


class Event(BaseModel):
    """What a browser converted. Never a file name or anything from inside a file."""

    source: str = Field(max_length=5)
    target: str = Field(max_length=5)
    result: Literal["done", "failed"]
    count: int = Field(1, ge=1, le=100)
    bytes: int = Field(0, ge=0, le=20_000_000_000)


@router.post("/events", status_code=204)
async def event(body: Event, request: Request) -> None:
    await rate_limit(request, "events", settings.rate_limit_events)
    if body.source not in KIND_OF or body.target not in KIND_OF:
        raise AppError("invalid_request", "Unknown format.")
    usage = request.app.state.usage
    if body.result == "done":
        usage.converted(body.source, body.target, body.count, body.bytes)
    else:
        usage.visitor_error(visitor(request), "browser_failed", body.source, body.target)
