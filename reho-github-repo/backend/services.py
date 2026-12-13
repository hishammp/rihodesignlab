import ipaddress
import logging
import os
import re
from html import escape
from html.parser import HTMLParser
from urllib.parse import urlparse

import httpx
import requests

logger = logging.getLogger(__name__)

# ---------- Object storage ----------
STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
APP_NAME = "riho-design-lab"
_storage_key = None


def init_storage(force: bool = False):
    global _storage_key
    if _storage_key and not force:
        return _storage_key
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": os.environ["EMERGENT_LLM_KEY"]}, timeout=30)
    resp.raise_for_status()
    _storage_key = resp.json()["storage_key"]
    return _storage_key


def _storage_call(method: str, path: str, headers: dict | None = None, **kw):
    url = f"{STORAGE_URL}/objects/{path}"
    resp = requests.request(method, url, headers={"X-Storage-Key": init_storage(), **(headers or {})}, **kw)
    if resp.status_code == 404:
        resp = requests.request(method, url, headers={"X-Storage-Key": init_storage(force=True), **(headers or {})}, **kw)
    resp.raise_for_status()
    return resp


def put_object(path: str, data: bytes, content_type: str) -> dict:
    return _storage_call("PUT", path, headers={"Content-Type": content_type}, data=data, timeout=120).json()


def get_object(path: str) -> tuple[bytes, str]:
    resp = _storage_call("GET", path, timeout=60)
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")


# ---------- Managed email ----------
EMAIL_BASE_URL = "https://integrations.emergentagent.com"

_SHORTENERS = ("bit.ly", "tinyurl.com", "t.co", "is.gd", "cutt.ly", "goo.gl", "rebrand.ly")
_CRED_ASK = ("reply with your password", "reply with the code", "send your password", "cvv",
             "send us your password", "enter your password below", "confirm your card number",
             "your full card number", "seed phrase", "recovery phrase", "verify your card",
             "social security number", "confirm your bank details")
_HOSTISH = re.compile(r"\b(?:https?://)?((?:[a-z0-9-]+\.)+[a-z]{2,})", re.I)


def _host_ok(host: str) -> bool:
    if not host or "xn--" in host:
        return False
    try:
        ipaddress.ip_address(host)
        return False
    except ValueError:
        pass
    return not any(host == s or host.endswith("." + s) for s in _SHORTENERS)


def _same_site(shown: str, real: str) -> bool:
    return shown == real or real.endswith("." + shown) or shown.endswith("." + real)


class _EmailScan(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags, self.urls, self.anchors = set(), [], []
        self._href, self._text = None, []

    def handle_starttag(self, tag, attrs):
        self.tags.add(tag.lower())
        self.urls += [v for k, v in attrs if k.lower() in ("href", "src") and v]
        if tag.lower() == "a":
            self._href = dict((k.lower(), v) for k, v in attrs).get("href")
            self._text = []

    def handle_data(self, data):
        if self._href is not None:
            self._text.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "a" and self._href is not None:
            self.anchors.append((self._href, "".join(self._text)))
            self._href, self._text = None, []


def _assert_safe_email(subject: str, html: str) -> None:
    scan = _EmailScan()
    scan.feed(html)
    if scan.tags & {"form", "input", "textarea", "select"}:
        raise ValueError("No forms or input fields in email (G2)")
    body = f"{subject}\n{html}".lower()
    for p in _CRED_ASK:
        if p in body:
            raise ValueError(f"Email asks the recipient for credentials: {p!r} (G2)")
    for url in scan.urls:
        low = url.strip().lower()
        if low.startswith(("mailto:", "tel:", "cid:", "#")):
            continue
        if not low.startswith("https://"):
            raise ValueError(f"Email links/assets must be absolute https: {url!r} (G3)")
        host = urlparse(low).hostname or ""
        if not _host_ok(host) or urlparse(low).username is not None:
            raise ValueError(f"Shortened, numeric-host or credential-bearing URL: {url!r} (G3)")
    for href, text in scan.anchors:
        real = urlparse(href.strip().lower()).hostname or ""
        if not real:
            continue
        for m in _HOSTISH.finditer(text):
            if not _same_site(m.group(1).lower(), real):
                raise ValueError(f"Anchor text {m.group(1)!r} != real link host {real!r} (G3)")


async def send_email(*, to: str, subject: str, html: str) -> str:
    _assert_safe_email(subject, html)
    payload = {"to": [to], "subject": subject, "html": html, "from_name": os.environ["EMAIL_FROM_NAME"]}
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(f"{EMAIL_BASE_URL}/api/v1/email/send",
                                 headers={"X-Email-Key": os.environ["EMERGENT_EMAIL_KEY"]}, json=payload)
    if resp.status_code >= 400:
        try:
            info = resp.json()
        except ValueError:
            info = {}
        raise RuntimeError(f"{resp.status_code} {info.get('code', '')} {info.get('message', resp.text)}")
    return resp.json().get("id", "")


def hot_lead_html(lead: dict) -> str:
    e = lambda v: escape(str(v or "—"))
    rows = [("Phone", lead.get("phone")), ("Location", lead.get("location")), ("Category", lead.get("category")),
            ("Construction", lead.get("construction_type")), ("Services", ", ".join(lead.get("services") or [])),
            ("Timeline", lead.get("timeline")), ("Notes", lead.get("notes"))]
    trs = "".join(f'<tr><td style="padding:6px 12px 6px 0;color:#5C6B64;font-size:13px;vertical-align:top">{k}</td>'
                  f'<td style="padding:6px 0;color:#1A2421;font-size:14px">{e(v)}</td></tr>' for k, v in rows)
    phone = re.sub(r"[^\d+]", "", lead.get("phone") or "")
    call = f'<p style="margin:20px 0 0"><a href="tel:{escape(phone)}" style="background:#0F382C;color:#ffffff;padding:10px 20px;border-radius:20px;text-decoration:none;font-size:14px">Call {e(lead.get("name"))}</a></p>' if phone else ""
    return (f'<table role="presentation" width="100%" style="background:#F8F6F0"><tr><td style="padding:24px;font-family:Arial,sans-serif">'
            f'<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border:1px solid #E0DAD0;border-radius:10px">'
            f'<tr><td style="background:#0F382C;color:#ffffff;padding:18px 24px;border-radius:10px 10px 0 0">'
            f'<div style="font-size:11px;letter-spacing:3px;color:#C9D6A8">RIHO DESIGN LAB · HOT LEAD</div>'
            f'<div style="font-size:22px;margin-top:6px">{e(lead.get("name"))}</div></td></tr>'
            f'<tr><td style="padding:20px 24px">'
            f'<p style="margin:0 0 6px;color:#DC2626;font-size:13px;font-weight:bold">Hot — {e(lead.get("label_reason"))}</p>'
            f'<p style="margin:0 0 16px;color:#1A2421;font-size:14px;line-height:1.6">{e(lead.get("summary"))}</p>'
            f'<table role="presentation">{trs}</table>{call}'
            f'<p style="margin:24px 0 0;font-size:12px;color:#888">Sent automatically by Riho Design Lab when Ashan captures a Hot lead. '
            f'Open your owner dashboard for the ready-to-send WhatsApp follow-up.</p>'
            f'</td></tr></table></td></tr></table>')
