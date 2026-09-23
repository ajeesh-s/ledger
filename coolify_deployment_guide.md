# Calm Coins (Ledger) — Coolify Deployment Guide (Hostinger VPS)

Deploying **Calm Coins** with **Coolify** on Hostinger VPS is fast, zero-downtime, and provides **automatic HTTPS / SSL certificates** without needing manual Certbot or Nginx setup.

---

## 🚀 Recommended Deployment Options in Coolify

You have **two simple methods** to deploy Calm Coins in Coolify:

---

### Option 1: Docker Compose Deployment (Recommended for Monorepos)

This method deploys the whole stack (Postgres + Fastify API + Next.js Web) from your Git repository using `docker-compose.yml`.

#### **Step 1: Add New Project in Coolify**
1. Open your Coolify Dashboard (e.g., `http://YOUR_VPS_IP:8000`).
2. Go to **Projects** -> Click **+ Add Project**.
3. Select **Environment** (e.g. `production`).

#### **Step 2: Connect Git Repository**
1. Click **+ Add New Resource** -> Select **Docker Compose**.
2. Select your Git Source (**GitHub / GitLab**) and pick your `ledger` repository.
3. Select your main branch (`main` / `master`).
4. Set **Compose File Location**: `./docker-compose.yml`.

#### **Step 3: Set Environment Variables in Coolify UI**
In Coolify Dashboard under the **Environment Variables** tab, add:

```ini
# Database credentials
POSTGRES_USER=ledger_prod_user
POSTGRES_PASSWORD=SetAStrongRandomDBPassword123!
POSTGRES_DB=ledger_prod_db

# Better Auth & Security
BETTER_AUTH_SECRET=YOUR_64_BYTE_RANDOM_HEX_STRING
BETTER_AUTH_URL=https://api.yourdomain.com
WEB_URL=https://app.yourdomain.com

# Frontend API URL
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
```

#### **Step 4: Configure Domains & SSL**
In Coolify under the **Domains** tab for each service:
- **`web` Service**: Set `https://app.yourdomain.com` (or `https://yourdomain.com`)
- **`api` Service**: Set `https://api.yourdomain.com` (or `https://yourdomain.com/api`)

*Coolify will automatically provision free Let's Encrypt SSL certificates for these domains!*

#### **Step 5: Deploy & Run DB Migrations**
1. Click **Deploy**.
2. Once deployed, open the **Terminal** tab for the `api` container in Coolify and run:
   ```bash
   pnpm --filter @ledger/db db:push
   pnpm --filter @ledger/db db:seed
   ```

---

### Option 2: Separate Coolify Services (Managed PostgreSQL + 2 Dockerfiles)

If you prefer using Coolify's built-in managed PostgreSQL database UI:

1. **Step 1: Create PostgreSQL Database**:
   - In Coolify, click **+ Add New Resource** -> **Database** -> **PostgreSQL**.
   - Note down the generated `DATABASE_URL` internal connection string (e.g. `postgres://postgres:password@postgresql-service:5432/postgres`).

2. **Step 2: Deploy Fastify API (`apps/api`)**:
   - Add **+ Add New Resource** -> **Application** -> **Dockerfile**.
   - Set **Dockerfile Location**: `./Dockerfile.api`.
   - Set **Domain**: `https://api.yourdomain.com`.
   - Set Environment Variables: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `WEB_URL`.

3. **Step 3: Deploy Next.js Web (`apps/web`)**:
   - Add **+ Add New Resource** -> **Application** -> **Dockerfile**.
   - Set **Dockerfile Location**: `./Dockerfile.web`.
   - Set Build Argument: `NEXT_PUBLIC_API_URL=https://api.yourdomain.com`.
   - Set **Domain**: `https://app.yourdomain.com`.

---

## ⚡ Automatic CD (Continuous Deployment)

When you push new commits to your GitHub repository:
- Coolify listens to GitHub webhooks.
- Automatically builds new Docker images without downtime.
- Preserves PostgreSQL database volumes across deployments.
