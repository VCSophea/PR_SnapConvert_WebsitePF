"""The one error type visitors see, and how errors are rendered."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response


STRIKES = {
    "invalid_request": "Sending junk instead of files", "unsupported": "Sending junk instead of files",
}


class AppError(Exception):
    """An error that is safe to show to visitors."""

    def __init__(self, code: str, message: str, status: int = 422) -> None:
        super().__init__(message)
        self.code, self.message, self.status = code, message, status
        self.source = self.target = ""  # the formats, for the operator
        self.reason = ""  # the technical cause, for the operator only: never sent to visitors


def error_response(request: Request, code: str, message: str, status: int) -> Response:
    headers = {"Cache-Control": "no-store"}
    if status == 429:
        headers["Retry-After"] = "60"
    return JSONResponse({"error": {"code": code, "message": message}}, status, headers)


async def _note(request: Request, code: str, source: str = "", target: str = "", reason: str = "") -> None:
    """Tell the operator, and count requests that no normal visitor keeps making."""
    from src.core.limits import strike, visitor  # limits needs this module first

    if code in STRIKES:
        await strike(request, STRIKES[code])
    if code != "rate_limited":
        request.app.state.usage.visitor_error(visitor(request), code, source, target, reason)


def register_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def on_app_error(request: Request, exc: AppError) -> Response:
        await _note(request, exc.code, exc.source, exc.target, exc.reason)
        return error_response(request, exc.code, exc.message, exc.status)

    @app.exception_handler(RequestValidationError)
    async def on_validation_error(request: Request, exc: RequestValidationError) -> Response:
        if request.url.path == "/api/feedback":  # the form can't send this, so it is no visitor's error
            from src.core.limits import strike

            await strike(request, "Sending junk as feedback")
            return error_response(request, "invalid_request", "Write a message of up to 1000 characters.", 422)
        await _note(request, "invalid_request")
        return error_response(request, "invalid_request", "This request is not valid.", 422)

    @app.exception_handler(Exception)
    async def on_crash(request: Request, exc: Exception) -> Response:
        request.app.state.notifier.alert(
            f"crash:{type(exc).__name__}",
            f"Unhandled {type(exc).__name__} in {request.url.path}. See: docker compose logs backend",
        )
        await _note(request, "server_error")
        return error_response(request, "server_error", "Something went wrong on our side. Try again.", 500)
