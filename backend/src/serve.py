"""Starts the API. Run with: python -m src.serve"""

import ctypes
import os

import uvicorn


def hide_secrets() -> None:
    """Close /proc/<pid>/environ to other programs of this user, so a document can't make LibreOffice read the tokens."""
    try:
        ctypes.CDLL(None).prctl(4, 0, 0, 0, 0)  # PR_SET_DUMPABLE = 0
    except (AttributeError, OSError):
        pass  # not Linux: a developer's computer


if __name__ == "__main__":
    hide_secrets()
    uvicorn.run(
        "src.main:app", host="0.0.0.0", port=int(os.environ.get("PORT") or 8000), access_log=False, server_header=False
    )
