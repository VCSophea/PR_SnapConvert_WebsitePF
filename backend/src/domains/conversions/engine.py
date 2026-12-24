"""Runs LibreOffice on one document, shut off from the network, the settings and other visitors' files."""

import asyncio
import logging
import os
import signal
import zipfile
from pathlib import Path

from src.core.config import settings
from src.core.exceptions import AppError

log = logging.getLogger("engine")

OUT = {
    "pdf": "pdf",
    "docx": "docx:MS Word 2007 XML",
    "odt": "odt:writer8",
    "rtf": "rtf:Rich Text Format",
    "txt": "txt:Text (encoded):UTF8",
    "xlsx": "xlsx:Calc MS Excel 2007 XML",
    "ods": "ods:calc8",
    "csv": "csv:Text - txt - csv (StarCalc):44,34,76,1",
    "pptx": "pptx:Impress MS PowerPoint 2007 XML",
    "odp": "odp:impress8",
}
IN = {"txt": "Text (encoded):UTF8", "csv": "Text - txt - csv (StarCalc):44,34,76,1", "pdf": "writer_pdf_import"}
ZIP_MARKS = {"docx": "word/", "xlsx": "xl/", "pptx": "ppt/", "odt": "content.xml", "ods": "content.xml", "odp": "content.xml"}
MAX_UNPACKED = 300 * 1024 * 1024
MAX_PARTS = 10_000

# No macros, no linked files, no updates of links.
PROFILE = """<?xml version="1.0" encoding="UTF-8"?>
<oor:items xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema">
<item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="DisableMacrosExecution"><value>true</value></prop></item>
<item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="MacroSecurityLevel"><value>3</value></prop></item>
<item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="BlockUntrustedRefererLinks"><value>true</value></prop></item>
<item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="DisableActiveContent"><value>true</value></prop></item>
<item oor:path="/org.openoffice.Office.Writer/Content/Update"><prop oor:name="Link"><value>2</value></prop></item>
<item oor:path="/org.openoffice.Office.Calc/Content/Update"><prop oor:name="Link"><value>2</value></prop></item>
</oor:items>"""

# The kernel should stop this program, not the API, if the server runs out of memory.
LAUNCH = 'echo 900 > /proc/self/oom_score_adj 2>/dev/null; ulimit -c 0; ulimit -f 409600; exec "$@"'


def wrong_type() -> AppError:
    return AppError("wrong_type", "This file doesn't match its name, or it is damaged.")


def check(path: Path, source: str) -> None:
    """Is it really the type its name says? Text is rewritten as UTF-8, so every language survives."""
    with path.open("rb") as f:
        head = f.read(8)
    if source in ("txt", "csv"):
        raw = path.read_bytes()
        if raw[:2] in (b"\xff\xfe", b"\xfe\xff"):
            text = raw.decode("utf-16", "replace")
        elif b"\0" in raw:
            raise wrong_type()
        else:
            try:
                text = raw.decode("utf-8-sig")
            except UnicodeDecodeError:
                text = raw.decode("cp1252", "replace")
        path.write_text(text, "utf-8")
    elif source in ZIP_MARKS:
        if head.startswith(b"\xd0\xcf\x11\xe0"):  # how Office wraps a file that has a password
            raise AppError("protected", "This file has a password. Remove it, then try again.")
        try:
            with zipfile.ZipFile(path) as z:
                parts = z.infolist()
        except (zipfile.BadZipFile, ValueError, NotImplementedError):
            raise wrong_type() from None
        if not any(p.filename.startswith(ZIP_MARKS[source]) for p in parts):
            raise wrong_type()
        if len(parts) > MAX_PARTS or sum(p.file_size for p in parts) > MAX_UNPACKED:
            raise AppError("too_large", "This file is too large to convert.", 413)
    elif source == "pdf":
        if not head.startswith(b"%PDF"):
            raise wrong_type()
    elif source == "rtf":
        if not head.startswith(b"{\\rtf"):
            raise wrong_type()
    elif not head.startswith((b"\xd0\xcf\x11\xe0", b"{\\rtf", b"PK")):  # doc, xls, ppt
        raise wrong_type()


async def convert(folder: Path, source: str, target: str) -> Path:
    """Converts folder/file.<source>. The caller deletes the folder."""
    file, out = folder / f"file.{source}", folder / "out"
    await asyncio.to_thread(check, file, source)
    user = folder / "profile" / "user"
    user.mkdir(parents=True)
    (user / "registrymodifications.xcu").write_text(PROFILE)
    args = [
        "sh", "-c", LAUNCH, "sh", settings.soffice, f"-env:UserInstallation=file://{folder}/profile",
        "--headless", "--norestore", "--nolockcheck", "--nodefault", "--nofirststartwizard",
        *([f"--infilter={IN[source]}"] if source in IN else []),
        "--convert-to", OUT[target], "--outdir", str(out), str(file),
    ]
    env = {"PATH": "/usr/bin:/bin", "HOME": str(folder), "TMPDIR": str(folder), "LANG": "C.UTF-8", "SAL_USE_VCLPLUGIN": "svp"}
    if os.path.exists(settings.sandbox_lib):
        env["LD_PRELOAD"] = settings.sandbox_lib
    process = await asyncio.create_subprocess_exec(
        *args, env=env, cwd=folder, start_new_session=True,
        stdin=asyncio.subprocess.DEVNULL, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT,
    )
    try:
        said, _ = await asyncio.wait_for(process.communicate(), settings.convert_timeout)
    except TimeoutError:
        raise AppError("timeout", "This file took too long to convert. Try a smaller one.", 504) from None
    finally:
        try:
            os.killpg(process.pid, signal.SIGKILL)  # LibreOffice starts helpers of its own
        except ProcessLookupError:
            pass
    result = out / f"file.{target}"
    if not result.is_file() or not result.stat().st_size:
        reason = said.decode("utf-8", "replace").replace(str(folder), "").strip()[-200:]
        log.warning("%s to %s failed (exit %s): %s", source, target, process.returncode, reason)
        # Only now, because a PDF that merely forbids copying carries this mark too and converts fine.
        if source == "pdf" and b"/Encrypt" in await asyncio.to_thread(file.read_bytes):
            raise AppError("protected", "This file has a password. Remove it, then try again.")
        error = AppError("convert_failed", "This file couldn't be converted. It may be damaged or have a password.")
        error.reason = f"exit {process.returncode}"
        raise error
    return result
