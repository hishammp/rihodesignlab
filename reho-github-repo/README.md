# Riho Design Lab — Website & Admin Portal

Full-stack web application for **Riho Design Lab** (Calicut, Kerala), featuring a public architectural services landing page, bilingual (English/Malayalam) AI lead-collection assistant (**Ashaan**), completed project portfolio gallery, and an authenticated owner dashboard.

## Repository Structure

```text
├── frontend/                 # React 19 + CRACO + Tailwind CSS SPA
│   ├── public/               # Static icons, logo, index.html
│   ├── src/
│   │   ├── components/       # Landing sections, AshanChat, Admin & UI components
│   │   ├── constants/        # Test IDs and constants
│   │   ├── hooks/            # Custom React hooks
│   │   ├── lib/              # Axios API client & utilities
│   │   └── pages/            # Landing, AdminLogin, AdminDashboard
│   ├── .env.example
│   └── package.json
├── backend/                  # Python FastAPI + Motor (MongoDB) API
│   ├── server.py             # API routes, SSE streaming, JWT auth, lead scoring
│   ├── services.py           # Object storage & Hot lead HTML email alerts
│   ├── requirements.txt
│   └── .env.example
├── deploy/                   # Hostinger VPS Nginx & systemd configs
│   ├── nginx-riho.conf
│   └── riho-backend.service
├── .github/workflows/ci.yml  # GitHub Actions CI (frontend build + backend syntax check)
└── DEPLOY_HOSTINGER_VPS.md   # Step-by-step Hostinger VPS deployment guide
```

## Local Development

### 1. Backend (FastAPI + MongoDB)
```bash
cd backend
python3 -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env          # Fill in MONGO_URL, JWT_SECRET, ADMIN_PASSWORD, EMERGENT_LLM_KEY, etc.
uvicorn server:app --reload --port 8000
```

### 2. Frontend (React)
```bash
cd frontend
cp .env.example .env          # Set REACT_APP_BACKEND_URL=http://localhost:8000 for local dev
npm install --legacy-peer-deps
npm start
```

## Deploying & Updating on Hostinger VPS via GitHub

See [`DEPLOY_HOSTINGER_VPS.md`](./DEPLOY_HOSTINGER_VPS.md) for initial server setup. After connecting your VPS to this GitHub repository, you can deploy updates anytime with:

```bash
cd /var/www/riho
git pull origin main
cd frontend && npm install --legacy-peer-deps && npm run build
sudo systemctl restart riho-backend
sudo systemctl reload nginx
```
