import asyncio

import pytest
from fastapi.testclient import TestClient

from src.core import limits
from src.core.config import settings
from src.main import app
from tests.test_usage import make, settle

SPAMMER, NORMAL = {"CF-Connecting-IP": "8.8.8.8"}, {"CF-Connecting-IP": "1.1.1.1"}


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(settings, "render", True)
    limits.running.clear()
    with TestClient(app, raise_server_exceptions=False) as c:
        yield c


def ask(client, headers):
    return client.post("/api/convert?source=docx&target=mp3", content=b"junk", headers=headers)


def test_a_spammer_is_blocked_and_nobody_else(client):
    codes = [ask(client, SPAMMER).status_code for _ in range(30)]
    assert codes[:20] == [422] * 20 and codes[-1] == 403
    assert client.post("/api/events", json={}, headers=SPAMMER).status_code == 403
    assert client.get("/api/health", headers=SPAMMER).status_code == 200
    assert ask(client, NORMAL).status_code == 422


def test_a_blocked_visitor_can_be_told_so_by_the_website(client):
    for _ in range(30):
        last = ask(client, {**SPAMMER, "Origin": "https://site.test"})
    assert last.json()["error"]["code"] == "spam_blocked"
    assert last.headers["access-control-allow-origin"] == "https://site.test"


def test_a_shared_proxy_address_is_never_blocked(client):
    # Without a real address everybody looks the same: blocking one would block all.
    codes = {ask(client, {"CF-Connecting-IP": "10.0.0.5"}).status_code for _ in range(60)}
    assert 403 not in codes


def test_the_address_header_counts_only_on_render(client, monkeypatch):
    monkeypatch.setattr(settings, "render", False)
    codes = [ask(client, {"CF-Connecting-IP": f"9.9.9.{i}"}).status_code for i in range(21)]
    assert codes[-1] == 429


def test_scanners_are_blocked_after_two_tries(client):
    assert [client.get(p, headers=SPAMMER).status_code for p in ("/.env", "/wp-login.php", "/api/convert")] == [404, 404, 403]


def test_oversized_requests_are_refused(client):
    assert client.post("/api/events", content=b"x" * 20_000, headers=NORMAL).status_code == 413


def test_blocks_get_longer(client):
    async def times():
        store, seen = app.state.store, []
        app.state.usage.spammer_blocked = lambda who, reason, seconds: seen.append(seconds)
        request = limits.Request({"type": "http", "app": app, "headers": [(b"cf-connecting-ip", b"8.8.4.4")], "client": None})
        for _ in range(4):
            await limits.strike(request, "x", 20)
            store.memory._data.pop(f"blocked:{limits.visitor(request)}")
        return seen

    assert client.portal.call(times) == [600, 3600, 86400, 86400]


def test_one_visitor_cannot_take_every_slot(client):
    request = limits.Request({"type": "http", "app": app, "headers": [(b"cf-connecting-ip", b"8.8.4.4")], "client": None})
    keys = [limits.take_slot(request, "convert", 3) for _ in range(3)]
    with pytest.raises(limits.AppError):
        limits.take_slot(request, "convert", 3)
    limits.free_slot(keys[0])
    assert limits.take_slot(request, "convert", 3)


def test_error_and_spam_messages():
    async def scenario():
        usage, sent = make()
        for _ in range(3):  # the same visitor trying again is one message
            usage.visitor_error("v1", "protected", "docx", "pdf")
        usage.spammer_blocked("abc123ff", "Too many requests", 600)
        await settle()
        assert len(sent) == 2
        assert "User Error" in sent[0] and "File has a password" in sent[0] and "DOCX → PDF" in sent[0]
        assert "\n• <b>Convert:</b>" in sent[0]
        assert "Spam Blocked" in sent[1] and "#ABC123" in sent[1] and "10 minutes" in sent[1]
        for i in range(12):
            usage.visitor_error(f"w{i}", "invalid_request")
        await settle()
        await usage.close()
        assert len(sent) == 3 and "12 User Errors" in sent[2] and "…and 2 more" in sent[2]

    asyncio.run(scenario())
