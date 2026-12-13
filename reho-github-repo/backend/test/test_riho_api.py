# Riho Design Lab API regression tests: auth, admin protected routes, leads, stats, checklist, snapshot, chat SSE
import json
import os
import time
import uuid

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
ADMIN_PASSWORD = "Riho@admin123"


@pytest.fixture(scope="module")
def token():
    r = requests.post(f"{BASE_URL}/api/auth/login", json={"password": ADMIN_PASSWORD}, timeout=30)
    if r.status_code != 200:
        pytest.skip(f"login failed {r.status_code} {r.text}")
    return r.json()["token"]


@pytest.fixture(scope="module")
def h(token):
    return {"Authorization": f"Bearer {token}"}


# Health
def test_root():
    r = requests.get(f"{BASE_URL}/api/", timeout=20)
    assert r.status_code == 200 and "Riho" in r.json()["message"]


# Auth
class TestAuth:
    def test_wrong_password(self):
        r = requests.post(f"{BASE_URL}/api/auth/login", json={"password": "wrong-TEST"}, timeout=20)
        assert r.status_code == 401
        assert r.json()["detail"] == "Incorrect password"

    def test_login_and_me(self, h):
        r = requests.get(f"{BASE_URL}/api/auth/me", headers=h, timeout=20)
        assert r.status_code == 200 and r.json()["role"] == "admin"

    @pytest.mark.parametrize("method,path", [
        ("get", "/api/auth/me"), ("get", "/api/admin/leads"), ("get", "/api/admin/stats"),
        ("get", "/api/admin/checklist?date=2026-01-01"), ("post", "/api/admin/snapshot"),
        ("get", "/api/admin/leads/xyz"), ("patch", "/api/admin/leads/xyz"),
    ])
    def test_protected_401(self, method, path):
        r = getattr(requests, method)(f"{BASE_URL}{path}", json={"status": "new"}, timeout=20)
        assert r.status_code == 401

    def test_invalid_token(self):
        r = requests.get(f"{BASE_URL}/api/admin/leads", headers={"Authorization": "Bearer abc.def.ghi"}, timeout=20)
        assert r.status_code == 401


# Leads / stats / checklist
class TestAdmin:
    def test_leads_list(self, h):
        r = requests.get(f"{BASE_URL}/api/admin/leads", headers=h, timeout=20)
        assert r.status_code == 200
        leads = r.json()
        assert isinstance(leads, list) and len(leads) >= 1
        l = leads[0]
        for k in ("id", "name", "phone", "summary", "label", "whatsapp_message", "status", "created_at"):
            assert k in l
        assert "_id" not in l
        assert l["label"] in ("Hot", "Warm", "Cold")

    def test_lead_get_404(self, h):
        r = requests.get(f"{BASE_URL}/api/admin/leads/nonexistent-TEST", headers=h, timeout=20)
        assert r.status_code == 404

    def test_patch_invalid_status(self, h):
        leads = requests.get(f"{BASE_URL}/api/admin/leads", headers=h, timeout=20).json()
        r = requests.patch(f"{BASE_URL}/api/admin/leads/{leads[0]['id']}", headers=h, json={"status": "bogus"}, timeout=20)
        assert r.status_code == 422

    def test_stats(self, h):
        r = requests.get(f"{BASE_URL}/api/admin/stats", headers=h, timeout=20)
        assert r.status_code == 200
        s = r.json()
        for k in ("total", "hot_week", "today", "pending"):
            assert isinstance(s[k], int)

    def test_checklist_persist(self, h):
        d = "2099-01-01"  # TEST date, isolated from real days
        r = requests.put(f"{BASE_URL}/api/admin/checklist", headers=h, json={"date": d, "checked": [0, 2, 2, 99, -1]}, timeout=20)
        assert r.status_code == 200 and r.json()["checked"] == [0, 2]
        g = requests.get(f"{BASE_URL}/api/admin/checklist", headers=h, params={"date": d}, timeout=20).json()
        assert g["checked"] == [0, 2] and len(g["items"]) == 6
        requests.put(f"{BASE_URL}/api/admin/checklist", headers=h, json={"date": d, "checked": []}, timeout=20)

    def test_snapshot(self, h):
        r = requests.post(f"{BASE_URL}/api/admin/snapshot", headers=h, timeout=90)
        assert r.status_code == 200
        assert len(r.json()["summary"]) > 20


def sse(session_id, message):
    r = requests.post(f"{BASE_URL}/api/chat/stream", json={"session_id": session_id, "message": message}, stream=True, timeout=120)
    assert r.status_code == 200, r.text
    assert "text/event-stream" in r.headers.get("content-type", "")
    events = []
    for line in r.iter_lines(decode_unicode=True):
        if line and line.startswith("data: "):
            events.append(json.loads(line[6:]))
    return events


# Chat SSE full flow -> lead creation
class TestChat:
    def test_validation(self):
        r = requests.post(f"{BASE_URL}/api/chat/stream", json={"session_id": "ab", "message": ""}, timeout=20)
        assert r.status_code == 422

    def test_full_conversation_creates_lead(self, h):
        sid = f"TEST-{uuid.uuid4().hex[:10]}"
        turns = [
            "Hi, I'm TEST_Anjali Nair, phone 9876543210",
            "Site is in Kozhikode, near Beach Road",
            "Residences",
            "New construction",
            "Full end-to-end: planning, approvals, construction management",
            "Want to start within a month, budget 80 lakhs, 10 cents plot. That's all.",
        ]
        complete = None
        text = ""
        for i, t in enumerate(turns):
            ev = sse(sid, t)
            types = [e["type"] for e in ev]
            assert "error" not in types, ev
            assert types[-1] == "done"
            text = "".join(e.get("content", "") for e in ev if e["type"] == "delta")
            assert "<<" not in text
            c = [e for e in ev if e["type"] == "complete"]
            if c:
                complete = c[0]
                break
        if not complete:
            # one extra nudge in case LLM asked a follow-up
            ev = sse(sid, "No, nothing else. Thank you.")
            text = "".join(e.get("content", "") for e in ev if e["type"] == "delta")
            c = [e for e in ev if e["type"] == "complete"]
            complete = c[0] if c else None
        assert complete, f"No complete event; last reply: {text}"
        assert "call you back shortly" in text
        lead_id = complete["lead_id"]
        lead = requests.get(f"{BASE_URL}/api/admin/leads/{lead_id}", headers=h, timeout=20).json()
        assert lead["session_id"] == sid
        assert "9876543210" in lead["phone"].replace(" ", "")
        assert lead["label"] in ("Hot", "Warm", "Cold")
        assert len(lead["summary"]) > 20
        assert lead["whatsapp_message"].startswith("Namaste")
        print("LEAD:", json.dumps(lead, indent=1))
        # status update persists
        p = requests.patch(f"{BASE_URL}/api/admin/leads/{lead_id}", headers=h, json={"status": "contacted"}, timeout=20)
        assert p.status_code == 200 and p.json()["status"] == "contacted"
        assert requests.get(f"{BASE_URL}/api/admin/leads/{lead_id}", headers=h, timeout=20).json()["status"] == "contacted"
        # completed session rejects further messages
        r = requests.post(f"{BASE_URL}/api/chat/stream", json={"session_id": sid, "message": "hello again"}, timeout=20)
        assert r.status_code == 400
        with open("/tmp/test_lead_id.txt", "w") as f:
            f.write(lead_id)
