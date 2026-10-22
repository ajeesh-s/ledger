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
# Both are your WEBSITE address — sign-in runs through the website, which forwards /api/auth/* to the API.
BETTER_AUTH_URL=https://www.yourdomain.com
WEB_URL=https://www.yourdomain.com

# Super Admin — created on first start; the password is never changed by later deploys
SUPERADMIN_EMAIL=you@yourdomain.com
SUPERADMIN_PASSWORD=AtLeast12CharsAndUnique

# Sign-up verification emails via Brevo (HTTPS API). EMAIL_FROM must be verified in Brevo.
BREVO_API_KEY=xkeysib-your-key
EMAIL_FROM=noreply@yourdomain.com
EMAIL_FROM_NAME=Calm Coins

# Optional "Continue with Google" (redirect URI: https://www.yourdomain.com/api/auth/callback/google)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Frontend (baked in at build time)
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
# PayPal donations: Live REST client ID (developer.paypal.com → Apps & Credentials).
# Empty = donors use the PayPal.me link instead of in-page buttons.
NEXT_PUBLIC_PAYPAL_CLIENT_ID=
NEXT_PUBLIC_PAYPAL_ME_LINK=https://paypal.me/yourname
# Canonical site address for SEO, sitemap and link previews
NEXT_PUBLIC_APP_URL=https://www.yourdomain.com
NEXT_PUBLIC_CONTACT_EMAIL=support@yourdomain.com
# Optional: Umami analytics (cookie-less) and Google Search Console
NEXT_PUBLIC_UMAMI_SRC=
NEXT_PUBLIC_UMAMI_WEBSITE_ID=
NEXT_PUBLIC_UMAMI_DOMAINS=www.yourdomain.com
NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=
```

Generate the secret with `openssl rand -hex 32`. `BETTER_AUTH_SECRET` and `SUPERADMIN_PASSWORD` are required in production.

#### **Step 4: Configure Domains & SSL**
In Coolify under the **Domains** tab for each service:
- **`web` Service**: Set `https://app.yourdomain.com` (or `https://yourdomain.com`)
- **`api` Service**: Set `https://api.yourdomain.com` (or `https://yourdomain.com/api`)

*Coolify will automatically provision free Let's Encrypt SSL certificates for these domains!*

#### **Step 5: Deploy**
1. Click **Deploy**. That's all — there are no migration or seed commands to run.
2. On start the API creates any missing tables/columns and seeds the default categories and the Super Admin (only if missing). Check the `api` logs for `✅ Seed complete`.
3. Sign in at `https://app.yourdomain.com/login` with `SUPERADMIN_EMAIL` / `SUPERADMIN_PASSWORD` to reach the backoffice at `/admin`.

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
   - Set Environment Variables: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `WEB_URL`, `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`.

3. **Step 3: Deploy Next.js Web (`apps/web`)**:
   - Add **+ Add New Resource** -> **Application** -> **Dockerfile**.
   - Set **Dockerfile Location**: `./Dockerfile.web`.
   - Set Build Arguments: `NEXT_PUBLIC_API_URL=https://api.yourdomain.com` and for donations `NEXT_PUBLIC_PAYPAL_CLIENT_ID=<live client id>` and `NEXT_PUBLIC_PAYPAL_ME_LINK=<your paypal.me link>`.
   - Set **Domain**: `https://app.yourdomain.com`.

---

## ⚡ Automatic CD (Continuous Deployment)

When you push new commits to your GitHub repository:
- Coolify listens to GitHub webhooks.
- Automatically builds new Docker images without downtime.
- Preserves PostgreSQL database volumes across deployments.
- On start, the API only **adds** missing tables/columns and seeds missing defaults — existing users and data are never deleted or overwritten, and the Super Admin password is never reset.
- **Never run `drizzle-kit push` / `pnpm db:push` against the production database** — it can drop columns or tables.
