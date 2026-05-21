# 🔐 Vault — Personal Finance Manager

Self-hosted personal finance app. React frontend, Go backend, Docker Compose.
Access via Tailscale on your phone at `http://<your-mint-hostname>:3002`.

---

## 🚀 Quick Start

```bash
# 1. Clone / copy this folder to your Linux Mint server
cd ~/vault

# 2. Start everything
docker compose up -d --build

# 3. Open in browser or phone (via Tailscale)
http://localhost:3002
# or
http://<tailscale-hostname>:3002
```

---

## ⚙️ First-Time Setup

1. Open Vault → tap **⚙️ Settings** (top right)
2. Paste your **OpenAI API key** → Save
3. Start adding **Income** and **Expenses**

---

## 🔄 Auto-Restart on Linux Mint Daily Reboot

### Option A: systemd service (recommended)

Create `/etc/systemd/system/vault.service`:

```ini
[Unit]
Description=Vault Personal Finance
Requires=docker.service
After=docker.service network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/home/YOUR_USERNAME/vault
ExecStart=/usr/bin/docker compose up -d
ExecStop=/usr/bin/docker compose down
TimeoutStartSec=90

[Install]
WantedBy=multi-user.target
```

```bash
# Replace YOUR_USERNAME with your actual username
sudo sed -i "s/YOUR_USERNAME/$USER/" /etc/systemd/system/vault.service
sudo systemctl daemon-reload
sudo systemctl enable vault.service
sudo systemctl start vault.service

# Check status
sudo systemctl status vault.service
```

### Option B: cron on reboot

```bash
crontab -e
# Add this line:
@reboot cd /home/YOUR_USERNAME/vault && docker compose up -d
```

### Docker restart policy
The `docker-compose.yml` already sets `restart: unless-stopped` on all containers.
This means containers auto-restart if they crash. The systemd service handles the
initial start after each Linux Mint daily reboot.

---

## 📦 Data

All your data lives in the **`vault_data`** Docker volume:
- Location: `/var/lib/docker/volumes/vault_vault_data/_data/vault.json`
- Persists across `docker compose down/up`
- Your OpenAI key is stored here (server-side only, never sent to browser)

### Backup

```bash
# Backup
docker run --rm -v vault_vault_data:/data -v $(pwd):/backup alpine \
  tar czf /backup/vault-backup-$(date +%Y%m%d).tar.gz -C /data .

# Restore
docker run --rm -v vault_vault_data:/data -v $(pwd):/backup alpine \
  tar xzf /backup/vault-backup-YYYYMMDD.tar.gz -C /data
```

---

## 🔧 Commands

```bash
# Start
docker compose up -d

# Stop
docker compose down

# Rebuild after code changes
docker compose up -d --build

# View logs
docker compose logs -f

# Backend logs only
docker compose logs -f backend

# Restart just backend
docker compose restart backend
```

---

## 📱 Tailscale Access

If Tailscale is running on your Linux Mint server:

```bash
# Find your Tailscale IP
tailscale ip -4

# Access from phone: http://<tailscale-ip>:3002
```

Add to your phone's home screen as a PWA: Safari/Chrome → Share → Add to Home Screen.

Note: full PWA install, service worker caching, and offline behavior require a secure origin
(`https://` or `localhost`). Plain `http://<tailscale-ip>:3002` still serves the app, but it
will not enable the full native PWA experience in mobile browsers.

---

## 🏗️ Architecture

```
Phone (browser) ──► nginx :3002
                         │
               ┌─────────┴─────────┐
               ▼                   ▼
        frontend :4173       backend :8080
        (React/Vite)         (Go HTTP)
                                   │
                            vault_data volume
                            (vault.json)
                                   │
                           OpenAI API (proxy)
```

The Go backend proxies all OpenAI requests — your API key is **never** in the browser.

---

## 🦘 Contractor Income Logic

When you set income type to **Contractor**:
- Enter your **in-hand daily rate** (after tax)
- Set **unpaid leave weeks** (school holidays, gaps, personal leave)
- App calculates: `billable days = working days in window − VIC public holidays − leave days`
- Annual income = `daily rate × billable days`
- Monthly = annual ÷ 12 (weighted by actual working days per month in Dashboard)

Victoria public holidays are pre-loaded for 2025–2026.
