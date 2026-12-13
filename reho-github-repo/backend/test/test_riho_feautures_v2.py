# Riho Design Lab v2 features: portfolio (projects + object storage), CSV export, hot-lead alert resend, Malayalam chat
import io
import json
import os
import uuid

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
ADMIN_PASSWORD = "Riho@admin123"

# 1x1 PNG
PNG = bytes.fromhex(
    "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360f8cfc0f01f0005000201"
    "e221bc330000000049454e44ae426082"
)
CREATED_LEADS_FILE = "/tmp/test_v2_lead_ids.txt"


@pytest.fixture(scope="module")
def h():
    r = requests.post(f"{BASE_URL}/api/auth/login", json={"password": ADMIN_PASSWORD}, timeout=30)
    if r.status_code != 200:
        pytest.skip(f"login failed {r.status_code}")
    return {"Authorization": f"Bearer {r.json()['token']}"}


# Portfolio
class TestPortfolio:
    def test_create_requires_auth(self):
        r = requests.post(f"{BASE_URL}/api/admin/projects", data={"title": "TEST_noauth"},
                          files={"file": ("a.png", PNG, "image/png")}, timeout=30)
        assert r.status_code == 401

    def test_delete_requires_auth(self):
        r = requests.delete(f"{BASE_URL}/api/admin/projects/xyz", timeout=20)
        assert r.status_code == 401

    def test_reject_non_image(self, h):
        r = requests.post(f"{BASE_URL}/api/admin/projects", headers=h, data={"title": "TEST_txt"},
                          files={"file": ("a.txt", b"hello", "text/plain")}, timeout=30)
        assert r.status_code == 400
        assert "JPG" in r.json()["detail"]

    def test_title_validation(self, h):
        r = requests.post(f"{BASE_URL}/api/admin/projects", headers=h, data={"title": "x"},
                          files={"file": ("a.png", PNG, "image/png")}, timeout=30)
        assert r.status_code == 422

    def test_create_list_image_delete(self, h):
        r = requests.post(f"{BASE_URL}/api/admin/projects", headers=h,
                          data={"title": "TEST_Riverside Villa", "location": "Calicut", "category": "Residences",
                                "year": "2024", "description": "TEST desc"},
                          files={"file": ("v.png", PNG, "image/png")}, timeout=120)
        assert r.status_code == 200, r.text
        p = r.json()
        pid = p["id"]
        try:
            assert p["title"] == "TEST_Riverside Villa" and p["year"] == "2024" and p["category"] == "Residences"
            assert p["image_path"]
            lst = requests.get(f"{BASE_URL}/api/projects", timeout=20).json()
            found = [x for x in lst if x["id"] == pid]
            assert found and "_id" not in found[0] and "is_deleted" not in found[0]
            img = requests.get(f"{BASE_URL}/api/projects/{pid}/image", timeout=60)
            assert img.status_code == 200
            assert img.headers["content-type"].startswith("image/png")
            assert img.content == PNG
        finally:
            d = requests.delete(f"{BASE_URL}/api/admin/projects/{pid}", headers=h, timeout=20)
        assert d.status_code == 200 and d.json()["ok"] is True
        lst = requests.get(f"{BASE_URL}/api/projects", timeout=20).json()
        assert pid not in [x["id"] for x in lst]
        assert requests.get(f"{BASE_URL}/api/projects/{pid}/image", timeout=20).status_code == 404
        assert requests.delete(f"{BASE_URL}/api/admin/projects/{pid}", headers=h, timeout=20).status_code == 404


# CSV export
class TestExport:
    def test_export_requires_auth(self):
        assert requests.get(f"{BASE_URL}/api/admin/leads/export", timeout=20).status_code == 401

    def test_export_csv(self, h):
        r = requests.get(f"{BASE_URL}/api/admin/leads/export", headers=h, timeout=30)
        assert r.status_code == 200
        assert r.headers["content-type"].startswith("text/csv")
        assert "attachment" in r.headers.get("content-disposition", "")
        assert r.content.startswith(b"\xef\xbb\xbf")
        text = r.content.decode("utf-8-sig")
        header = text.splitlines()[0]
        assert header.startswith("Created At,Name,Phone,Location")
        assert "Language" in header
        n = len(requests.get(f"{BASE_URL}/api/admin/leads", headers=h, timeout=20).json())
        import csv
        rows = list(csv.reader(io.StringIO(text)))
        assert len(rows) - 1 == n


# Alert resend
class TestAlert:
    def test_alert_requires_auth(self):
        assert requests.post(f"{BASE_URL}/api/admin/leads/xyz/alert", timeout=20).status_code == 401

    def test_alert_404(self, h):
        assert requests.post(f"{BASE_URL}/api/admin/leads/nonexistent-TEST/alert", headers=h, timeout=20).status_code == 404


def sse(session_id, message):
    r = requests.post(f"{BASE_URL}/api/chat/stream", json={"session_id": session_id, "message": message}, stream=True, timeout=180)
    assert r.status_code == 200, r.text
    events = [json.loads(l[6:]) for l in r.iter_lines(decode_unicode=True) if l and l.startswith("data: ")]
    return events


def has_malayalam(t):
    return any("\u0d00" <= c <= "\u0d7f" for c in t)


# Malayalam chat -> lead with language=Malayalam, English values; Hot lead -> alert_status
class TestMalayalamChat:
    def test_malayalam_flow(self, h):
        sid = f"TEST-ml-{uuid.uuid4().hex[:8]}"
        turns = [
            "നമസ്കാരം, എന്റെ പേര് TEST_സുരേഷ് ആണ്, ഫോൺ 9847012345",
            "സ്ഥലം കോഴിക്കോട്, ഫറോക്ക്",
            "വീട് (Residences)",
            "പുതിയ നിർമ്മാണം",
            "പ്ലാനിംഗ് മുതൽ നിർമ്മാണം വരെ എല്ലാം വേണം (full end-to-end)",
            "അടുത്ത മാസം തന്നെ തുടങ്ങണം, ബജറ്റ് 1 കോടി. വേറെ ഒന്നുമില്ല.",
        ]
        complete, text, replies = None, "", []
        for t in turns + ["ഇല്ല, വേറെ ഒന്നുമില്ല. നന്ദി."]:
            ev = sse(sid, t)
            assert "error" not in [e["type"] for e in ev], ev
            text = "".join(e.get("content", "") for e in ev if e["type"] == "delta")
            replies.append(text)
            c = [e for e in ev if e["type"] == "complete"]
            if c:
                complete = c[0]
                break
        print("REPLIES:", json.dumps(replies, ensure_ascii=False, indent=1))
        assert all(has_malayalam(x) for x in replies), "Not all replies in Malayalam"
        assert complete, f"no complete; last: {text}"
        assert "നന്ദി" in text
        lid = complete["lead_id"]
        with open(CREATED_LEADS_FILE, "a") as f:
            f.write(lid + "\n")
        import time
        time.sleep(8)
        lead = requests.get(f"{BASE_URL}/api/admin/leads/{lid}", headers=h, timeout=20).json()
        print("LEAD:", json.dumps(lead, ensure_ascii=False, indent=1))
        assert lead["language"] == "Malayalam"
        assert not has_malayalam(lead["summary"]) and not has_malayalam(lead["location"]) and not has_malayalam(lead["name"])
        assert "9847012345" in lead["phone"].replace(" ", "")
        if lead["label"] == "Hot":
            assert lead["alert_status"] in ("sent", "failed")
            r = requests.post(f"{BASE_URL}/api/admin/leads/{lid}/alert", headers=h, timeout=60)
            assert r.status_code == 200 and r.json()["alert_status"] in ("sent", "failed")
            print("ALERT STATUS:", r.json()["alert_status"])
