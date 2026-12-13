# Riho Design Lab — Hostinger VPS Deployment Guide

## 1. Upload & Extract
Upload this zip to your Hostinger VPS (e.g. `/var/www/riho`):
```bash
sudo mkdir -p /var/www/riho
sudo unzip reho-hostinger-vps.zip -d /var/www/riho
# Move contents if extracted into /var/www/riho/reho.com
cd /var/www/riho
```

## 2. Backend Setup (FastAPI + MongoDB)
1. Ensure Python 3.11+, MongoDB, Nginx, and Node.js 18+ are installed.
2. Create a Python virtual environment and install dependencies:
   ```bash
   cd /var/www/riho/backend
   python3 -m venv venv
   source venv/bin/activate
   pip install -r requirements.txt
   ```
3. Configure environment variables:
   ```bash
   cp .env.example .env
   nano .env
   ```
   Fill in `MONGO_URL`, `DB_NAME`, `JWT_SECRET`, `ADMIN_PASSWORD`, `EMERGENT_LLM_KEY`, `EMERGENT_EMAIL_KEY`, `OWNER_ALERT_EMAIL`, and `CORS_ORIGINS`.
4. Install and start the systemd service:
   ```bash
   sudo cp /var/www/riho/deploy/riho-backend.service /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable --now riho-backend
   sudo systemctl status riho-backend
   ```

## 3. Frontend Build (React + CRACO)
1. Configure `.env` (leave `REACT_APP_BACKEND_URL` empty for same-domain `/api` reverse proxy):
   ```bash
   cd /var/www/riho/frontend
   cp .env.example .env
   ```
2. Install packages and build production assets:
   ```bash
   yarn install   # or: npm install --legacy-peer-deps
   yarn build     # or: npm run build
   ```
   This outputs the static production bundle to `/var/www/riho/frontend/build`.

## 4. Nginx & SSL (HTTPS)
1. Copy the Nginx config and replace `yourdomain.com` with your actual domain:
   ```bash
   sudo cp /var/www/riho/deploy/nginx-riho.conf /etc/nginx/sites-available/riho
   sudo nano /etc/nginx/sites-available/riho
   sudo ln -s /etc/nginx/sites-available/riho /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   ```
2. Enable free SSL via Certbot:
   ```bash
   sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
   ```
