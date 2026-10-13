#!/usr/bin/env bash
# deploy.sh — One-Click Production Deployment Script for Hostinger VPS

set -e

echo "🚀 Starting Calm Coins (Ledger) Production Deployment on Hostinger VPS..."

# 1. Check if .env exists
if [ ! -f .env ]; then
    echo "⚠️ .env file not found. Creating from .env.example..."
    cp .env.example .env
    echo "🔑 Generating random BETTER_AUTH_SECRET..."
    SECRET=$(openssl rand -hex 32 2>/dev/null || head -c 64 /dev/urandom | xxd -p | tr -d '\n')
    sed -i "s/BETTER_AUTH_SECRET=.*/BETTER_AUTH_SECRET=${SECRET}/g" .env
    echo "✅ Created .env with auto-generated BETTER_AUTH_SECRET."
fi

# Super Admin password: generated once on first deploy. It's only applied when the admin is first
# created; later deploys never change it.
if ! grep -q "^SUPERADMIN_PASSWORD=..*" .env; then
    ADMIN_PW=$(openssl rand -base64 24 2>/dev/null | tr -d '/+=' | cut -c1-24)
    grep -q "^SUPERADMIN_PASSWORD=" .env && sed -i "s/^SUPERADMIN_PASSWORD=.*/SUPERADMIN_PASSWORD=${ADMIN_PW}/" .env || echo "SUPERADMIN_PASSWORD=${ADMIN_PW}" >> .env
    echo "🔐 Generated SUPERADMIN_PASSWORD in .env — note it down: ${ADMIN_PW}"
fi

# 2. Build and launch Docker containers
echo "📦 Building and launching Docker containers..."
docker compose down --remove-orphans || true
docker compose build --no-cache
docker compose up -d

echo "⏳ Waiting for PostgreSQL & API containers to be fully healthy..."
sleep 10

# 3. Database
# No manual migration or seed step: on every start the API runs an additive, idempotent setup
# (CREATE TABLE / ADD COLUMN IF NOT EXISTS) and seeds only the default categories and the Super Admin
# when they're missing. Nothing is ever dropped or deleted, so redeploys are safe.
# Do NOT run `drizzle-kit push` against production — it can drop columns/tables and lose data.
echo "🩺 Checking API health..."
for i in $(seq 1 30); do
    if docker compose exec -T api node -e "fetch('http://localhost:4000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1; then
        echo "✅ API is healthy."
        break
    fi
    sleep 2
done

echo "🎉 Deployment Successful!"
echo "------------------------------------------------------"
echo "Web App running at:   http://localhost:3000 (Proxy: port 80)"
echo "API Backend running at: http://localhost:4000 (Proxy: /api/)"
echo "PostgreSQL database:  port 5432"
echo "------------------------------------------------------"
echo "Run 'docker compose logs -f' to view live application logs."
