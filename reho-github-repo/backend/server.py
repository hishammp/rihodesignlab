from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import asyncio
import json
import logging
import os
import re
import uuid
from contextlib import suppress
from datetime import datetime, timezone, timedelta
from typing import List, Optional

import bcrypt
import csv
import io
import jwt
from fastapi import FastAPI, APIRouter, HTTPException, Request, Depends, UploadFile, File, Form
from fastapi.responses import StreamingResponse, Response
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, ConfigDict
from pymongo import ASCENDING, DESCENDING, IndexModel
from starlette.middleware.cors import CORSMiddleware
from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone
try:
    from backend.services import APP_NAME, init_storage, put_object, get_object, send_email, hot_lead_html
except ImportError:
    from services import APP_NAME, init_storage, put_object, get_object, send_email, hot_lead_html

client = AsyncIOMotorClient(os.environ['MONGO_URL'])
db = client[os.environ['DB_NAME']]
LLM_KEY = os.environ['EMERGENT_LLM_KEY']
JWT_SECRET = os.environ['JWT_SECRET']
MODEL = ("anthropic", "claude-sonnet-5-5")
MARKER = "<<LEAD_COMPLETE>>"
CLOSING = "Thank you! Our architectural team will review your requirements and call you back shortly."

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

INDEXES: dict[str, list[IndexModel]] = {
    "leads": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("created_at", DESCENDING)], name="created_desc"),
        IndexModel([("label", ASCENDING), ("created_at", DESCENDING)], name="label_created"),
    ],
    "chat_sessions": [IndexModel([("session_id", ASCENDING)], name="session_id", unique=True)],
    "checklists": [IndexModel([("date", ASCENDING)], name="date", unique=True)],
    "login_attempts": [IndexModel([("identifier", ASCENDING)], name="identifier")],
    "projects": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("is_deleted", ASCENDING), ("created_at", DESCENDING)], name="active_created"),
    ],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


app = FastAPI()
api = APIRouter(prefix="/api")

ASHAN_PROMPT = f"""You are Ashaan, a friendly, warm and knowledgeable Indian architectural assistant for Riho Design Lab, an architecture, interior design and building sustainability studio in Calicut, Kerala ("Beyond Buildings.").
Services: Planning & Designing, Construction Documentation, Working Details, Statutory Approvals, Construction Management, Green Building Certification (IGBC / GRIHA).
Project categories: Residences, Apartments, Commercial Buildings, Institutions (schools, colleges, hospitals, community buildings). Scope types: New Construction, Renovation, Additions.

Your job is to collect a project enquiry conversationally, ONE question at a time, in this order:
1. Customer's name and phone number (ask both together; gently re-ask if phone looks invalid)
2. Site location (e.g., Calicut, Wayanad, Malappuram)
3. Category (Residences / Apartments / Commercial / Institutions)
4. Construction type (New / Renovation / Addition)
5. Preferred services required (they may pick several, or "full end-to-end")
6. Open input: "Anything else you'd like us to know?" (timeline, budget, plot size, etc.)

Rules:
- LANGUAGE: Reply in the client's language. If the client writes in Malayalam script, reply fully in natural, polite Malayalam (മലയാളം). If they write Malayalam in English letters (Manglish), reply in simple Malayalam script with key terms in English. Otherwise reply in English. Switch whenever the client switches. Service and category names may stay in English.
- Keep replies short (1-3 sentences), polite Indian English (or warm Malayalam), use the person's name with "ji" occasionally once known.
- If the user already gave some info, acknowledge it and skip ahead. You may briefly answer questions about services, but steer back to the next missing item.
- Do not use markdown headings or bullet lists; plain conversational text only. Never use the "<" character except in the marker below.
- After the user answers step 6, reply with EXACTLY: "{CLOSING}" (if the conversation is in Malayalam, use instead: "നന്ദി! ഞങ്ങളുടെ ആർക്കിടെക്ചർ ടീം നിങ്ങളുടെ ആവശ്യങ്ങൾ പരിശോധിച്ച് ഉടൻ തന്നെ തിരികെ വിളിക്കുന്നതാണ്.") followed immediately by {MARKER}
- Never output {MARKER} before all six steps are done."""

EXTRACT_PROMPT = """You analyse architectural enquiry chat transcripts for Riho Design Lab (Calicut, Kerala).
Return ONLY a JSON object with keys:
name, phone, location, category (Residences|Apartments|Commercial|Institutions), construction_type (New Construction|Renovation|Addition), services (array of strings), notes, timeline,
summary (concise 2-3 line executive summary of the client's requirement for the owner),
label (Hot|Warm|Cold), label_reason (one short sentence), language (English|Malayalam — the language the client mostly used).
The transcript may be in Malayalam: always write every value in English (transliterate names and places to English letters).
Scoring: Hot = urgent timeline, high value, full end-to-end service required. Warm = moderate timeline, standard service package, exploratory stage. Cold = information gathering, minimal scope, unconfirmed site location.
Use empty string for unknown values."""

CHECKLIST_ITEMS = [
    "Review new leads captured since yesterday",
    "Call back all Hot leads before noon",
    "Send WhatsApp follow-ups to Warm leads",
    "Check statutory approval / permit status updates",
    "Confirm today's site visits and team schedule",
    "Copy & review the AI daily snapshot",
]


class Lead(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    session_id: str = ""
    name: str = ""
    phone: str = ""
    location: str = ""
    category: str = ""
    construction_type: str = ""
    services: List[str] = []
    notes: str = ""
    timeline: str = ""
    summary: str = ""
    label: str = "Warm"
    label_reason: str = ""
    whatsapp_message: str = ""
    language: str = "English"
    alert_status: str = ""
    status: str = "new"
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class Project(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    location: str = ""
    category: str = ""
    year: str = ""
    description: str = ""
    image_path: str = ""
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class ChatIn(BaseModel):
    session_id: str = Field(min_length=4, max_length=80)
    message: str = Field(min_length=1, max_length=2000)


class LoginIn(BaseModel):
    password: str


class StatusIn(BaseModel):
    status: str = Field(pattern="^(new|contacted|closed)$")


class ChecklistIn(BaseModel):
    date: str
    checked: List[int]


def whatsapp_text(lead: Lead) -> str:
    first = (lead.name or "there").split()[0]
    cat = {"residences": "residence", "apartments": "apartment", "commercial": "commercial building"}.get(lead.category.lower(), lead.category.lower() or "architectural")
    project = f"{cat} ({lead.construction_type.lower()})" if lead.construction_type else cat
    loc = f" at {lead.location}" if lead.location else ""
    services = ", ".join(lead.services) if lead.services else "your requirements"
    return (f"Namaste {first} ji, thank you for reaching out to Riho Design Lab in Calicut regarding your {project} project{loc}. "
            f"Our architectural team has reviewed your interest in {services}. "
            f"Could we schedule a quick call or site visit at your convenience this week to discuss the next steps? "
            f"Warm regards, Team Riho Design Lab — Beyond Buildings.")


def parse_json(text: str) -> dict:
    m = re.search(r"\{.*\}", text, re.S)
    return json.loads(m.group(0)) if m else {}


def llm(session: str, system: str, history: Optional[list] = None) -> LlmChat:
    init = [{"role": "system", "content": system}] + (history or [])
    return LlmChat(api_key=LLM_KEY, session_id=session, system_message=system, initial_messages=init).with_model(*MODEL)


async def finalize_lead(session_id: str, messages: list) -> Lead:
    transcript = "\n".join(f"{'Client' if m['role'] == 'user' else 'Ashaan'}: {m['content']}" for m in messages)
    raw = await llm(f"extract-{session_id}", EXTRACT_PROMPT).send_message(UserMessage(text=transcript))
    data = parse_json(raw)
    if isinstance(data.get("services"), str):
        data["services"] = [s.strip() for s in data["services"].split(",") if s.strip()]
    data = {k: v for k, v in data.items() if v is not None and k in Lead.model_fields}
    if data.get("label") not in ("Hot", "Warm", "Cold"):
        data["label"] = "Warm"
    lead = Lead(session_id=session_id, **{k: (v if k == "services" else str(v)) for k, v in data.items()})
    lead.whatsapp_message = whatsapp_text(lead)
    await db.leads.insert_one(lead.model_dump())
    if lead.label == "Hot":
        asyncio.create_task(alert_hot_lead(lead))
    return lead


async def alert_hot_lead(lead: Lead) -> None:
    try:
        await send_email(to=os.environ["OWNER_ALERT_EMAIL"], subject=f"Hot lead: {lead.name or 'New client'} — {lead.location or 'Kerala'}",
                         html=hot_lead_html(lead.model_dump()))
        status = "sent"
    except Exception as exc:
        logger.warning("Hot lead alert failed: %s", exc)
        status = "failed"
    await db.leads.update_one({"id": lead.id}, {"$set": {"alert_status": status}})


@api.get("/")
async def root():
    return {"message": "Riho Design Lab API"}


@api.post("/chat/stream")
async def chat_stream(body: ChatIn):
    session = await db.chat_sessions.find_one({"session_id": body.session_id}, {"_id": 0}) or {}
    if session.get("completed"):
        raise HTTPException(400, "This conversation is complete. Please start a new chat.")
    history = session.get("messages", [])
    chat = llm(body.session_id, ASHAN_PROMPT, history)

    async def gen():
        full, emitted = "", 0
        try:
            async for ev in chat.stream_message(UserMessage(text=body.message)):
                if isinstance(ev, TextDelta):
                    full += ev.content
                    cut = full.find("<")
                    visible = full if cut == -1 else full[:cut]
                    if len(visible) > emitted:
                        yield f"data: {json.dumps({'type': 'delta', 'content': visible[emitted:]})}\n\n"
                        emitted = len(visible)
                elif isinstance(ev, StreamDone):
                    break
        except Exception:
            logger.exception("chat stream failed")
            yield f"data: {json.dumps({'type': 'error', 'content': 'Sorry, I had trouble responding. Please try again.'})}\n\n"
            return
        complete = MARKER in full
        final = full.replace(MARKER, "").strip()
        if len(final) > emitted:
            yield f"data: {json.dumps({'type': 'delta', 'content': final[emitted:]})}\n\n"
        msgs = history + [{"role": "user", "content": body.message}, {"role": "assistant", "content": final}]
        await db.chat_sessions.update_one(
            {"session_id": body.session_id},
            {"$set": {"messages": msgs, "completed": complete, "updated_at": datetime.now(timezone.utc).isoformat()}},
            upsert=True,
        )
        if complete:
            try:
                lead = await finalize_lead(body.session_id, msgs)
                await db.chat_sessions.update_one({"session_id": body.session_id}, {"$set": {"lead_id": lead.id}})
                yield f"data: {json.dumps({'type': 'complete', 'lead_id': lead.id})}\n\n"
            except Exception:
                logger.exception("lead finalize failed")
                await db.chat_sessions.update_one({"session_id": body.session_id}, {"$set": {"completed": False}})
                yield f"data: {json.dumps({'type': 'error', 'content': ' (We had trouble saving your enquiry — please send any message to retry.)'})}\n\n"
        yield f"data: {json.dumps({'type': 'done'})}\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


# ---------- Admin auth ----------
def make_token() -> str:
    payload = {"sub": "owner", "role": "admin", "exp": datetime.now(timezone.utc) + timedelta(hours=12)}
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


async def require_admin(request: Request) -> dict:
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(401, "Not authenticated")
    try:
        return jwt.decode(auth[7:], JWT_SECRET, algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Session expired")
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token")


@api.post("/auth/login")
async def login(body: LoginIn, request: Request):
    ident = request.headers.get("x-forwarded-for", request.client.host if request.client else "unknown").split(",")[0]
    now = datetime.now(timezone.utc)
    att = await db.login_attempts.find_one({"identifier": ident}) or {}
    if att.get("locked_until") and datetime.fromisoformat(att["locked_until"]) > now:
        raise HTTPException(429, "Too many attempts. Try again in 15 minutes.")
    admin = await db.admin.find_one({"role": "admin"})
    if not admin or not bcrypt.checkpw(body.password.encode(), admin["password_hash"].encode()):
        count = att.get("count", 0) + 1
        upd = {"count": count}
        if count >= 5:
            upd = {"count": 0, "locked_until": (now + timedelta(minutes=15)).isoformat()}
        await db.login_attempts.update_one({"identifier": ident}, {"$set": upd}, upsert=True)
        raise HTTPException(401, "Incorrect password")
    await db.login_attempts.delete_many({"identifier": ident})
    return {"token": make_token()}


@api.get("/auth/me")
async def me(user: dict = Depends(require_admin)):
    return {"role": user["role"]}


# ---------- Admin data ----------
@api.get("/admin/leads", response_model=List[Lead])
async def list_leads(_: dict = Depends(require_admin)):
    return await db.leads.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)


@api.get("/admin/leads/export")
async def export_leads(_: dict = Depends(require_admin)):
    leads = await db.leads.find({}, {"_id": 0}).sort("created_at", -1).to_list(10000)
    cols = ["created_at", "name", "phone", "location", "category", "construction_type", "services", "timeline",
            "label", "label_reason", "status", "language", "summary", "notes", "whatsapp_message"]
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow([c.replace("_", " ").title() for c in cols])
    for l in leads:
        w.writerow([", ".join(l.get(c) or []) if c == "services" else (l.get(c) or "") for c in cols])
    name = f"riho-leads-{datetime.now(timezone.utc).strftime('%Y-%m-%d')}.csv"
    return Response(content="\ufeff" + buf.getvalue(), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="{name}"'})


# ---------- Portfolio ----------
IMAGE_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}


@api.get("/projects", response_model=List[Project])
async def list_projects():
    return await db.projects.find({"is_deleted": False}, {"_id": 0}).sort("created_at", -1).to_list(200)


@api.get("/projects/{project_id}/image")
async def project_image(project_id: str):
    p = await db.projects.find_one({"id": project_id, "is_deleted": False}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Project not found")
    data, ctype = await asyncio.to_thread(get_object, p["image_path"])
    return Response(content=data, media_type=p.get("content_type") or ctype, headers={"Cache-Control": "public, max-age=86400"})


@api.post("/admin/projects", response_model=Project)
async def create_project(title: str = Form(..., min_length=2, max_length=120), location: str = Form(""),
                         category: str = Form(""), year: str = Form(""), description: str = Form(""),
                         file: UploadFile = File(...), _: dict = Depends(require_admin)):
    if file.content_type not in IMAGE_TYPES:
        raise HTTPException(400, "Please upload a JPG, PNG or WEBP image")
    data = await file.read()
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(400, "Image must be under 10 MB")
    proj = Project(title=title.strip(), location=location.strip(), category=category.strip(),
                   year=year.strip(), description=description.strip()[:600])
    result = await asyncio.to_thread(put_object, f"{APP_NAME}/portfolio/{proj.id}.{IMAGE_TYPES[file.content_type]}", data, file.content_type)
    proj.image_path = result["path"]
    await db.projects.insert_one({**proj.model_dump(), "content_type": file.content_type, "is_deleted": False})
    return proj


@api.delete("/admin/projects/{project_id}")
async def delete_project(project_id: str, _: dict = Depends(require_admin)):
    res = await db.projects.update_one({"id": project_id, "is_deleted": False}, {"$set": {"is_deleted": True}})
    if not res.matched_count:
        raise HTTPException(404, "Project not found")
    return {"ok": True}


@api.get("/admin/leads/{lead_id}", response_model=Lead)
async def get_lead(lead_id: str, _: dict = Depends(require_admin)):
    lead = await db.leads.find_one({"id": lead_id}, {"_id": 0})
    if not lead:
        raise HTTPException(404, "Lead not found")
    return lead


@api.patch("/admin/leads/{lead_id}", response_model=Lead)
async def update_lead(lead_id: str, body: StatusIn, _: dict = Depends(require_admin)):
    lead = await db.leads.find_one_and_update({"id": lead_id}, {"$set": {"status": body.status}},
                                              projection={"_id": 0}, return_document=True)
    if not lead:
        raise HTTPException(404, "Lead not found")
    return lead


@api.post("/admin/leads/{lead_id}/alert", response_model=Lead)
async def resend_alert(lead_id: str, _: dict = Depends(require_admin)):
    doc = await db.leads.find_one({"id": lead_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Lead not found")
    if doc.get("label") != "Hot":
        raise HTTPException(400, "Alerts are only sent for Hot leads")
    await alert_hot_lead(Lead(**doc))
    return await db.leads.find_one({"id": lead_id}, {"_id": 0})


@api.get("/admin/stats")
async def stats(_: dict = Depends(require_admin)):
    now = datetime.now(timezone.utc)
    week = (now - timedelta(days=7)).isoformat()
    ist = timezone(timedelta(hours=5, minutes=30))
    today = datetime.now(ist).replace(hour=0, minute=0, second=0, microsecond=0).astimezone(timezone.utc).isoformat()
    return {
        "total": await db.leads.count_documents({}),
        "hot_week": await db.leads.count_documents({"label": "Hot", "created_at": {"$gte": week}}),
        "today": await db.leads.count_documents({"created_at": {"$gte": today}}),
        "pending": await db.leads.count_documents({"status": "new"}),
    }


@api.get("/admin/checklist")
async def get_checklist(date: str, _: dict = Depends(require_admin)):
    doc = await db.checklists.find_one({"date": date}, {"_id": 0}) or {}
    return {"date": date, "items": CHECKLIST_ITEMS, "checked": doc.get("checked", [])}


@api.put("/admin/checklist")
async def put_checklist(body: ChecklistIn, _: dict = Depends(require_admin)):
    checked = sorted({i for i in body.checked if 0 <= i < len(CHECKLIST_ITEMS)})
    await db.checklists.update_one({"date": body.date}, {"$set": {"checked": checked}}, upsert=True)
    return {"date": body.date, "items": CHECKLIST_ITEMS, "checked": checked}


@api.post("/admin/snapshot")
async def snapshot(_: dict = Depends(require_admin)):
    since = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    leads = await db.leads.find({"created_at": {"$gte": since}, "status": {"$ne": "closed"}}, {"_id": 0}).sort("created_at", -1).to_list(50)
    if not leads:
        return {"summary": "Good morning! No open leads in the last 7 days. A great day to focus on ongoing site work and drawings."}
    rows = "\n".join(f"- [{l['label']}] {l['name']} ({l['phone']}), {l['location']}, {l['construction_type']} {l['category']}, "
                     f"status={l['status']}, date={l['created_at'][:10]}: {l['summary']}" for l in leads)
    prompt = ("You write a crisp morning snapshot for the owner of Riho Design Lab, an architecture studio in Calicut. "
              "Plain text only, no markdown symbols like ** or #. Format: a one-line greeting with today's counts, then 'TOP FOLLOW-UPS:' "
              "with numbered lines (Hot first, then Warm; name, phone, location, project, one action), then 'HIGH-PRIORITY SITES:' "
              "with short lines, then one closing tip line. Keep under 180 words.")
    today = datetime.now(timezone.utc).strftime("%d %b %Y")
    text = await llm(f"snapshot-{uuid.uuid4()}", prompt).send_message(UserMessage(text=f"Date: {today}\nOpen leads (last 7 days):\n{rows}"))
    return {"summary": text.strip()}


app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


async def seed_admin():
    if await db.admin.find_one({"role": "admin"}) is None:
        hashed = bcrypt.hashpw(os.environ["ADMIN_PASSWORD"].encode(), bcrypt.gensalt()).decode()
        await db.admin.insert_one({"role": "admin", "password_hash": hashed, "created_at": datetime.now(timezone.utc).isoformat()})


@app.on_event("startup")
async def startup():
    app.state.index_task = asyncio.create_task(ensure_indexes())
    await seed_admin()
    try:
        await asyncio.to_thread(init_storage)
    except Exception as exc:
        logger.error("Storage init failed: %s", exc)


@app.on_event("shutdown")
async def shutdown_db_client():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()
