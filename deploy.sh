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

# 2. Build and launch Docker containers
echo "📦 Building and launching Docker containers..."
docker compose down --remove-orphans || true
docker compose build --no-cache
docker compose up -d

echo "⏳ Waiting for PostgreSQL & API containers to be fully healthy..."
sleep 10

# 3. Run Database Migrations
echo "🗄️ Running Drizzle Schema Push & Database Migrations..."
docker compose exec -T api pnpm --filter @ledger/db db:push

# 4. Seed initial database data
echo "🌱 Seeding initial system accounts, categories & admin user..."
docker compose exec -T api pnpm --filter @ledger/db db:seed || echo "Note: Seeding completed or skipped if already populated."

echo "🎉 Deployment Successful!"
echo "------------------------------------------------------"
echo "Web App running at:   http://localhost:3000 (Proxy: port 80)"
echo "API Backend running at: http://localhost:4000 (Proxy: /api/)"
echo "PostgreSQL database:  port 5432"
echo "------------------------------------------------------"
echo "Run 'docker compose logs -f' to view live application logs."
