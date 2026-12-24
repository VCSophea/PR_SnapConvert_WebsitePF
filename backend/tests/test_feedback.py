import pytest
from fastapi.testclient import TestClient

from src.core.config import settings
from src.main import app

GOOD = {"kind": "problem", "message": "File <b>fails</b> & stops", "contact": "@dara", "page": "/km/jpg-to-png"}


@pytest.fixture
def site(monkeypatch):
    monkeypatch.setattr(settings, "render", True)
    sent, state = [], {"ok": True}

    async def send(text, html=False):
        sent.append(text)
        return state["ok"]

    with TestClient(app, raise_server_exceptions=False) as client:
        monkeypatch.setattr(app.state.notifier, "cfg", settings.model_copy(update={"telegram_bot_token": "t", "telegram_chat_id": "1"}))
        app.state.notifier.send = send

        def post(ip="1.1.1.1", **changes):
            return client.post("/api/feedback", json={**GOOD, **changes}, headers={"CF-Connecting-IP": ip})

        yield post, sent, state


def test_feedback_reaches_telegram_as_harmless_text(site):
    post, sent, _ = site
    assert post().status_code == 200
    assert "New Feedback" in sent[0] and "🐞 Problem" in sent[0] and "@dara" in sent[0]
    assert "File &lt;b&gt;fails&lt;/b&gt; &amp; stops" in sent[0]
    assert "/km/jpg-to-png" in sent[0] and "1.1.1.1" not in sent[0]


def test_contact_is_optional(site):
    post, sent, _ = site
    assert post(contact="  ").status_code == 200 and "Reply to" not in sent[0]


@pytest.mark.parametrize("bad", [{"message": "   "}, {"message": "x" * 1001}, {"kind": "other"}, {"page": "/<b>"}])
def test_junk_is_refused(site, bad):
    post, sent, _ = site
    assert post(**bad).status_code == 422 and sent == []


def test_a_lost_message_is_never_reported_as_sent(site):
    post, _, state = site
    state["ok"] = False
    res = post()
    assert res.status_code == 503 and res.json()["error"]["code"] == "feedback_failed"


def test_bots_that_fill_the_hidden_field_are_ignored(site):
    post, sent, _ = site
    assert post(trap="http://spam.test").status_code == 200 and sent == []


def test_one_visitor_cannot_flood_the_group(site):
    post, sent, _ = site
    assert [post().status_code for _ in range(6)] == [200] * 5 + [429]
    assert post(ip="8.8.8.8").status_code == 200


def test_many_visitors_together_cannot_flood_the_group(site):
    post, sent, _ = site
    codes = [post(ip=f"9.9.9.{i}").status_code for i in range(12)]
    assert codes == [200] * 10 + [503] * 2
    assert sum("New Feedback" in s for s in sent) == 10
