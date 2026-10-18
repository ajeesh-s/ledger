# Calm Coins (Ledger) — Production Release Guide (Hostinger VPS)

This guide provides step-by-step instructions for deploying **Calm Coins** to a **Hostinger VPS** using Docker containers.

---

## 🏗️ Architecture Overview

The production environment consists of 4 isolated Docker containers running in a unified Docker network:

```
                          ┌──────────────────────────┐
                          │   Hostinger VPS (Ports)  │
                          │   Port 80 (HTTP)         │
                          │   Port 443 (HTTPS)       │
                          └────────────┬─────────────┘
                                       │
                                       ▼
                       ┌───────────────────────────────┐
                       │   calm_coins_proxy (Nginx)    │
                       └───────┬───────────────┬───────┘
                               │               │
                     /api/     │               │  / (Web App)
                               ▼               ▼
          ┌──────────────────────────┐   ┌──────────────────────────┐
          │  calm_coins_api (Fastify)│   │ calm_coins_web (Next.js) │
          │  Port 4000               │   │ Port 3000                │
          └────────────┬─────────────┘   └──────────────────────────┘
                       │
                       ▼
          ┌──────────────────────────┐
          │ calm_coins_db (Postgres) │
          │ Port 5432                │
          └──────────────────────────┘
```

---

## 📋 Prerequisites & VPS Specs

- **Hostinger VPS**: KVM 1 or KVM 2 running **Ubuntu 22.04 / 24.04 LTS**.
- **RAM**: Minimum 2 GB (4 GB recommended).
- **Domain**: Registered domain or subdomain pointed to your VPS IP address (e.g. `calmcoins.yourdomain.com`).

---

## Step 1: Connect to your Hostinger VPS & Install Docker

1. Open your terminal and SSH into your Hostinger VPS:
   ```bash
   ssh root@YOUR_HOSTINGER_VPS_IP
   ```

2. Update system packages and install Docker + Docker Compose:
   ```bash
   # Update system
   apt update && apt upgrade -y

   # Install prerequisite packages
   apt install -y ca-certificates curl gnupg lsb-release git openssl

   # Add Docker official GPG key & repository
   mkdir -p /etc/apt/keyrings
   curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
   echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" | tee /etc/apt/sources.list.d/docker.list > /dev/null

   # Install Docker Engine & Compose plugin
   apt update
   apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

   # Verify Docker installation
   docker --version
   docker compose version
   ```

---

## Step 2: Configure Hostinger DNS Records

In your **Hostinger hPanel** -> **DNS Zone Editor**, add `A` records pointing your domain to your VPS IP address:

| Type | Name | Points to | TTL |
|------|------|-----------|-----|
| `A` | `@` (or `app`) | `YOUR_HOSTINGER_VPS_IP` | 14400 |
| `A` | `api` (Optional if using subdomain) | `YOUR_HOSTINGER_VPS_IP` | 14400 |

---

## Step 3: Clone Code & Configure Production `.env`

1. Clone your project repository into `/opt/ledger`:
   ```bash
   git clone https://github.com/YOUR_GITHUB_USERNAME/ledger.git /opt/ledger
   cd /opt/ledger
   ```

2. Create production `.env` file from the provided example:
   ```bash
   cp .env.example .env
   ```

3. Generate a strong 64-byte random hex string for `BETTER_AUTH_SECRET`:
   ```bash
   openssl rand -hex 32
   ```

4. Edit `.env` to match your domain and generated secret:
   ```bash
   nano .env
   ```

   **Production Environment File (`.env`) Example:**
   ```ini
   # ─── Environment ───
   NODE_ENV=production

   # ─── PostgreSQL Database Settings ───
   POSTGRES_USER=ledger_prod_user
   POSTGRES_PASSWORD=SetAStrongRandomDBPassword123!
   POSTGRES_DB=ledger_prod_db
   DATABASE_URL=postgres://ledger_prod_user:SetAStrongRandomDBPassword123!@db:5432/ledger_prod_db

   # ─── Better Auth Security ───
   BETTER_AUTH_SECRET=YOUR_64_BYTE_RANDOM_HEX_STRING_HERE
   BETTER_AUTH_URL=https://yourdomain.com
   WEB_URL=https://yourdomain.com

   # ─── Super Admin (created on first start; the password is never changed by later releases) ───
   SUPERADMIN_EMAIL=you@yourdomain.com
   SUPERADMIN_PASSWORD=AtLeast12CharsAndUnique

   # Sign-up verification emails via Brevo (HTTPS API). EMAIL_FROM must be verified in Brevo.
   BREVO_API_KEY=xkeysib-your-key
   EMAIL_FROM=noreply@yourdomain.com
   EMAIL_FROM_NAME=Calm Coins

   # ─── Next.js Public Client Environment (baked in at build time) ───
   NEXT_PUBLIC_API_URL=https://yourdomain.com
   # PayPal donations: Live REST client ID (developer.paypal.com → Apps & Credentials).
   # Empty = donors use the PayPal.me link instead of in-page buttons.
   NEXT_PUBLIC_PAYPAL_CLIENT_ID=
   NEXT_PUBLIC_PAYPAL_ME_LINK=https://paypal.me/yourname
   ```

   > `BETTER_AUTH_SECRET` and `SUPERADMIN_PASSWORD` are required. If there's no `.env` yet, `deploy.sh` creates one with a random `BETTER_AUTH_SECRET`; whenever `SUPERADMIN_PASSWORD` is empty it generates one and prints it once — note it down.

---

## Step 4: One-Click Production Deployment

Run the automated deployment script:

```bash
chmod +x deploy.sh
./deploy.sh
```

Alternatively, run manually via Docker Compose:

```bash
# 1. Build Docker images
docker compose build

# 2. Start all 4 containers in detached mode
docker compose up -d

# That's it — no migration or seed commands. On start the API creates any missing
# tables/columns and seeds the default categories + Super Admin (only if missing).
```

### What happens on every release

- The API runs an **additive, idempotent** setup: `CREATE TABLE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS`. Nothing is dropped, deleted or overwritten.
- Only the default categories (if none exist) and the Super Admin (if missing) are seeded. **No demo data.**
- The Super Admin password is applied only when the admin is first created. Changing `SUPERADMIN_PASSWORD` later has no effect — except that a legacy insecure default password (`password123` from older releases) is replaced once.
- **Never run `drizzle-kit push` / `pnpm db:push` against production** — it can drop columns or tables.
- `docker compose down` keeps the database volume; never add `-v` unless you intend to wipe all data.

---

## Step 5: Secure with Free SSL Certificate (HTTPS)

To issue a free Let's Encrypt SSL certificate via Certbot:

1. Install Certbot on the host VPS:
   ```bash
   apt install -y certbot python3-certbot-nginx
   ```

2. Stop Nginx container temporarily for certificate issuance:
   ```bash
   docker compose stop nginx
   ```

3. Generate certificate for your domain:
   ```bash
   certbot certonly --standalone -d yourdomain.com --non-interactive --agree-tos --email admin@yourdomain.com
   ```

4. Update `nginx.conf` to include HTTPS directives pointing to `/etc/letsencrypt/live/yourdomain.com/`:
   ```nginx
   server {
       listen 80;
       server_name yourdomain.com;
       return 301 https://$host$request_uri;
   }

   server {
       listen 443 ssl http2;
       server_name yourdomain.com;

       ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
       ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;
       
       # ... rest of location blocks proxying to web (3000) and api (4000)
   }
   ```

5. Restart the proxy container:
   ```bash
   docker compose up -d nginx
   ```

---

## Step 6: Verify Deployment & System Health

1. **Check Container Status**:
   ```bash
   docker compose ps
   ```
   *Output should show all 4 containers (`calm_coins_db`, `calm_coins_api`, `calm_coins_web`, `calm_coins_proxy`) in state `Up`.*

2. **Check API Health Endpoint**:
   ```bash
   curl http://localhost:4000/health
   ```
   *Response:* `{"status":"ok"}`

3. **Check Live Container Logs**:
   ```bash
   docker compose logs -f api
   docker compose logs -f web
   ```

---

## 🛠️ Handy Hostinger Maintenance Commands

| Action | Command |
|--------|---------|
| **View Live Logs** | `docker compose logs -f` |
| **Restart Application** | `docker compose restart` |
| **Update Code & Redeploy** | `git pull && ./deploy.sh` (safe: data is never deleted) |
| **Database Backup** | `docker compose exec db pg_dump -U ledger_prod_user ledger_prod_db > backup.sql` |
| **Database Restore** | `cat backup.sql \| docker compose exec -T db psql -U ledger_prod_user ledger_prod_db` |
| **Stop All Services** | `docker compose down` |
