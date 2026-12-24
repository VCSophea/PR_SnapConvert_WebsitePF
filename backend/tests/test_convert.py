"""Real conversions with the real LibreOffice, so they run in the Docker test image."""

import http.server
import io
import re
import threading
import zipfile
import zlib
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from src.core import limits
from src.core.config import settings
from src.core.formats import SERVER_TARGETS
from src.main import app

pytestmark = pytest.mark.skipif(not Path(settings.soffice).exists(), reason="LibreOffice is not installed")
TEXT = "SnapConvert សួស្តី ภาษาไทย مرحبا 你好\nSecond line"
CSV = 'name,price\nសៀវភៅ,12.50\n"a, b",3\n'


@pytest.fixture(scope="module")
def client():
    with TestClient(app, raise_server_exceptions=False) as c:
        yield c


@pytest.fixture(autouse=True)
def no_rate_limit(monkeypatch):
    monkeypatch.setattr(settings, "rate_limit_convert", 10_000)
    limits.running.clear()


def convert(client, data, source, target):
    return client.post(f"/api/convert?source={source}&target={target}", content=data)


@pytest.fixture(scope="module")
def samples(client):
    """One file of every type, made by the converter itself."""
    made = {"txt": TEXT.encode(), "csv": CSV.encode()}
    for source, targets in (("txt", ("docx", "odt", "rtf", "pdf")), ("csv", ("xlsx", "ods"))):
        for target in targets:
            res = convert(client, made[source], source, target)
            assert res.status_code == 200, (target, res.text)
            made[target] = res.content
    made["odp"] = slides()
    made["pptx"] = convert(client, made["odp"], "odp", "pptx").content
    return made


def pack(files):
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w") as z:
        for name, text in files.items():
            z.writestr(name, text)
    return out.getvalue()


NS = " ".join(f'xmlns:{k}="{v}"' for k, v in {
    "office": "urn:oasis:names:tc:opendocument:xmlns:office:1.0", "text": "urn:oasis:names:tc:opendocument:xmlns:text:1.0",
    "draw": "urn:oasis:names:tc:opendocument:xmlns:drawing:1.0", "xlink": "http://www.w3.org/1999/xlink",
    "svg": "urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0",
}.items())


def odf(kind, body):
    mime = f"application/vnd.oasis.opendocument.{kind}"
    return pack({
        "mimetype": mime,
        "content.xml": f'<?xml version="1.0"?><office:document-content {NS} office:version="1.2"><office:body>{body}</office:body></office:document-content>',
        "META-INF/manifest.xml": '<?xml version="1.0"?><manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0">'
        f'<manifest:file-entry manifest:full-path="/" manifest:media-type="{mime}"/>'
        '<manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>',
    })


def slides():
    return odf("presentation", '<office:presentation><draw:page draw:name="p1"><draw:frame svg:width="10cm" svg:height="3cm" svg:x="1cm" svg:y="1cm">'
                               "<draw:text-box><text:p>Hello slide</text:p></draw:text-box></draw:frame></draw:page></office:presentation>")


MAGIC = {"pdf": b"%PDF", "docx": b"PK", "odt": b"PK", "xlsx": b"PK", "ods": b"PK", "pptx": b"PK", "odp": b"PK", "rtf": b"{\\rtf"}
PAIRS = [(s, t) for s, targets in SERVER_TARGETS.items() for t in targets if s != t and s not in ("doc", "xls", "ppt")]


@pytest.mark.parametrize(("source", "target"), PAIRS)
def test_every_pair_works(client, samples, source, target):
    res = convert(client, samples[source], source, target)
    assert res.status_code == 200, res.text
    if target in MAGIC:
        assert res.content.startswith(MAGIC[target])
    else:
        assert "សៀវភៅ" in res.text if target == "csv" else "សួស្តី" in res.text and "你好" in res.text


def test_old_text_encodings_are_read(client):
    assert convert(client, "café".encode("utf-16"), "txt", "pdf").content.startswith(b"%PDF")


@pytest.mark.parametrize(("data", "source", "code"), [
    (b"not a document", "docx", "wrong_type"), (b"\xd0\xcf\x11\xe0 encrypted", "xlsx", "protected"),
    (b"hello", "pdf", "wrong_type"), (b"a\0b", "txt", "wrong_type"), (b"", "txt", "invalid_request"),
    (pack({"xl/a.xml": "x"}), "docx", "wrong_type"), (b"%PDF-1.7 broken", "pdf", "convert_failed"),
    (b"%PDF-1.7 broken /Encrypt 9 0 R", "pdf", "protected"),
])
def test_bad_files_get_a_clear_answer(client, data, source, code):
    target = "docx" if source == "pdf" else "pdf"
    assert convert(client, data, source, target).json()["error"]["code"] == code


def test_a_zip_bomb_is_refused(client):
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("word/document.xml", b"0" * (301 * 1024 * 1024))
    assert convert(client, out.getvalue(), "docx", "pdf").json()["error"]["code"] == "too_large"


def test_big_uploads_stop_at_the_limit(client, monkeypatch):
    monkeypatch.setattr(settings, "max_upload_mb", 1)
    assert convert(client, b"x" * 1_100_000, "txt", "pdf").status_code == 413


def test_slow_files_are_stopped(client, monkeypatch):
    monkeypatch.setattr(settings, "convert_timeout", 0.05)
    assert convert(client, b"hello", "txt", "pdf").json()["error"]["code"] == "timeout"


def test_nothing_is_left_behind(client, tmp_path, monkeypatch):
    monkeypatch.setattr("tempfile.tempdir", str(tmp_path))
    assert convert(client, b"hello", "txt", "pdf").status_code == 200
    assert convert(client, b"junk", "docx", "pdf").status_code == 422
    assert list(tmp_path.iterdir()) == [] and app.state.waiting == 0


def test_a_document_cannot_reach_the_network_or_other_files(client, tmp_path):
    asked = []

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            asked.append(self.path)
            self.send_response(404)
            self.end_headers()

        do_HEAD = do_OPTIONS = do_PROPFIND = do_GET

        def log_message(self, *args):
            pass

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    secret = tmp_path / "secret.txt"
    secret.write_text("TOPSECRET")
    base = f"http://127.0.0.1:{server.server_port}"
    body = f"""<office:text><text:p>Visible</text:p>
      <text:section text:name="a"><text:section-source xlink:href="file://{secret}"/><text:p>x</text:p></text:section>
      <text:section text:name="b"><text:section-source xlink:href="{base}/section.txt"/><text:p>y</text:p></text:section>
      <text:p><draw:frame svg:width="5cm" svg:height="5cm"><draw:image xlink:href="{base}/pixel.png" xlink:type="simple"/></draw:frame></text:p>
    </office:text>"""
    res = convert(client, odf("text", body), "odt", "txt")
    pdf = convert(client, odf("text", body), "odt", "pdf")
    server.shutdown()
    assert res.status_code == 200 and "Visible" in res.text and pdf.status_code == 200
    assert "TOPSECRET" not in res.text
    assert asked == []


def test_events_accept_known_formats_only(client):
    good = {"source": "png", "target": "webp", "result": "done", "count": 2, "bytes": 5000}
    assert client.post("/api/events", json=good).status_code == 204
    assert client.post("/api/events", json={**good, "source": "<b>"}).status_code == 422
    assert client.post("/api/events", json={**good, "count": 5000}).status_code == 422


def test_only_the_website_may_call_the_api(client):
    ask = {"Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type"}
    assert client.options("/api/convert", headers={**ask, "Origin": "https://site.test"}).status_code == 200
    assert client.options("/api/convert", headers={**ask, "Origin": "https://evil.test"}).status_code == 400


def pdf_fonts(data):
    """Names of the fonts in a PDF, without the random prefix."""
    parts = [data]
    for m in re.finditer(rb"stream\r?\n", data):
        try:
            parts.append(zlib.decompressobj().decompress(data[m.end():]))
        except zlib.error:
            pass
    return {name.decode() for part in parts for name in re.findall(rb"/BaseFont\s*/(?:[A-Z]{6}\+)?([\w-]+)", part)}


@pytest.mark.parametrize("font", ["Khmer OS", "Khmer OS Battambang", "Arial", "Calibri", "Times New Roman"])
def test_khmer_uses_one_font(client, font):
    # Khmer letters borrowed from a second font lose their joined forms.
    text = "".join(f"\\u{ord(c)}?" for c in "សួស្តី ខ្ញុំស្រឡាញ់កម្ពុជា")
    rtf = "{\\rtf1\\ansi{\\fonttbl{\\f0 %s;}}{\\rtlch\\af0\\ltrch\\f0 %s}\\par}" % (font, text)
    res = convert(client, rtf.encode(), "rtf", "pdf")
    assert res.status_code == 200, res.text
    assert len(pdf_fonts(res.content)) == 1, pdf_fonts(res.content)
