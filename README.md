# Calm Coins

**Calm, payday-to-payday budgeting. Free forever — no ads, no bank connection, no data selling.**

Calm Coins is a personal finance app built around one question: *how much is safe to spend until my next payday?* You log income and spending yourself (in seconds), give each pay cycle's money a job in budget envelopes, plan your way out of debt and keep an eye on recurring bills. Every feature is free for everyone; the project is supported by optional donations.

---

## Features

| Area | What it does |
| --- | --- |
| **Dashboard** | *Safe to spend* (monthly income − debt minimums − budgeted envelopes), today / week / month / pay-cycle / custom stats, spending by category, recent activity, recurring bills. |
| **Transactions** | Quick Log from anywhere (press **N**, or the **+** button on mobile), search, filters (type, account, category, pay cycle, custom dates), day-grouped ledger with daily totals, edit/delete, CSV export, repeat-as-bill. |
| **Budget** | Pay cycles anchored to your payday (1st–28th). Envelopes per category with progress bars, overspent alerts, roll-over, "Suggest amounts". |
| **Accounts** | Everyday, bills, savings… balances per account and transfers between them. |
| **Debts** | Avalanche vs Snowball comparison, extra-payment simulator, debt-free date, log payments. |
| **Subscriptions** | Recurring bills ordered by next charge, monthly & yearly cost, pause, mark paid. |
| **Insights** | Plain-language tips about your spending. |
| **Settings** | Profile, base currency (150+), payday, usual income, categories, light/dark/system theme. |
| **Guided tour** | 15-step spotlight tour of the real app. Offered once on each user's first sign-in; replay any time from **Take a tour** (sidebar) / **Tour** (mobile header). |
| **Support** | Donation page (coffee / pizza / test-phone / laptop fund) — see [Donations](#donations). |
| **Backoffice** | Super Admin area at `/admin`: users, roles, feature modules, usage stats. |

Design: warm neutrals with the burgundy + gold Calm Coins brand, full light and dark themes, mobile-first layout (sidebar on desktop, bottom tab bar on phones), calm motion that respects *reduce motion*.

---

## Architecture

pnpm workspaces + Turborepo:

```
ledger/
├── apps/
│   ├── web/      Next.js 16 (App Router), React 19, Tailwind CSS v4, Radix UI, framer-motion
│   ├── api/      Fastify 5 REST API (/v1/*), Better Auth (/api/auth/*), Zod validation
│   └── admin/    Placeholder Next.js app (the real backoffice lives in web at /admin)
└── packages/
    ├── core/     Pure domain logic: integer money, pay periods, safe-to-spend, debt simulator, insights
    ├── db/       Drizzle ORM schema, startup schema/seed (seed.ts), Postgres or embedded PGlite
    ├── schema/   Shared Zod schemas
    └── ui/       Shared theme tokens (Mantine ramps used by apps/admin)
```

- **Money** is stored as integer minor units (`BigInt`), never floats.
- **Database:** Postgres when `DATABASE_URL` is set; otherwise an embedded PGlite database in `packages/db/.pglite-data` (zero setup for local dev).
- **Web ↔ API:** the web app rewrites `/api/auth/*` and `/v1/*` to the API (`API_INTERNAL_URL`, default `http://localhost:4000` in dev).

---

## Getting started (local development)

**Prerequisites:** Node.js ≥ 22, pnpm ≥ 9.

```bash
git clone https://github.com/ajeesh-s/ledger.git
cd ledger
pnpm install
pnpm dev
```

- Web: http://localhost:3000
- API: http://localhost:4000 (health check: `/health`)

No database or `.env` is needed for local development: the API uses embedded PGlite and, on start, creates the tables, the default categories and a dev Super Admin (`admin@ledger.com` / `password123`).

Then **sign up** at http://localhost:3000/signup to create a normal user. The tour starts on your first sign-in.

> Run only **one** API process at a time against the same PGlite folder — two processes opening it at once can corrupt it. Delete `packages/db/.pglite-data` to start from scratch.

### Dev conveniences (never active in production)

- **Developer shortcuts** on the login page sign in as a persona without a password.
- The API accepts an `x-user-email` header to act as an existing user (used by the shortcuts and tests). Unknown emails get `401`.

### Environment variables

The API reads variables from the process environment (there is no automatic `.env` loading in dev — export them or prefix the command). See [`.env.example`](.env.example) for the full annotated list.

| Variable | Used by | Default | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | api | *(unset → PGlite)* | Postgres connection string. Neon/Supabase/RDS get SSL automatically. |
| `PGLITE_DATA_DIR` | api | `packages/db/.pglite-data` | Where the embedded dev database lives. |
| `BETTER_AUTH_SECRET` | api | dev fallback | **Required in production** (`openssl rand -hex 32`). |
| `BETTER_AUTH_URL` | api | `http://localhost:3000` (dev) | Public URL the browser uses for auth. |
| `WEB_URL` | api | `http://localhost:3000` | Allowed CORS origin. |
| `API_PORT` / `API_HOST` | api | `4000` / `0.0.0.0` | |
| `SUPERADMIN_EMAIL` | api | `admin@ledger.com` | Super Admin created on first start. |
| `SUPERADMIN_PASSWORD` | api | `password123` (dev only) | **Required in production** (≥ 12 chars). Applied only when the admin is first created. |
| `RATE_LIMIT_MAX` | api | `100` | Requests per minute per IP. Raise only for local e2e runs. |
| `LOG_LEVEL` | api | `info` | |
| `API_INTERNAL_URL` | web (server) | `http://localhost:4000` dev / `http://api:4000` prod | Target of the `/v1` and `/api/auth` rewrites. |
| `NEXT_PUBLIC_API_URL` | web (build) | — | Public API URL (build-time). |
| `NEXT_PUBLIC_APP_URL` | web (build) | `http://localhost:3000` | Used for metadata. |
| `NEXT_PUBLIC_DONATE_URL` | web (build) | *(unset → "Donations coming soon")* | Your Buy Me a Coffee / Ko-fi / GitHub Sponsors / Stripe Payment Link. |

---

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Run web + API (and packages) in watch mode |
| `pnpm build` | Production builds for all apps |
| `pnpm test` | Unit tests (core, web, API) |
| `pnpm typecheck` | TypeScript across the monorepo |
| `pnpm lint` | ESLint |
| `pnpm db:seed` | Run the idempotent startup seed manually (it also runs on every API start) |
| `pnpm db:studio` | Drizzle Studio for browsing the database |

> `pnpm db:push` exists for throwaway local databases only. **Never run it against production** — it can drop columns and tables.

---

## Production data safety

On every start (so on every release) the API runs [`packages/db/src/seed.ts`](packages/db/src/seed.ts):

- **Additive schema only** — `CREATE TABLE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS`. Nothing is ever dropped, deleted or overwritten.
- **Seeds only** the 24 default categories (if none exist) and the Super Admin (if missing). No demo users, accounts or transactions.
- **Super Admin password** comes from `SUPERADMIN_PASSWORD` and is set once, when the admin is created. Later releases never change it. Exception: if an old database still has the insecure legacy default (`password123`), it is replaced once with `SUPERADMIN_PASSWORD`.
- Without `SUPERADMIN_PASSWORD` in production the admin is created without a password and a warning is logged.

---

## Donations

Calm Coins is free; donations keep it running. Set `NEXT_PUBLIC_DONATE_URL` at **build time** of the web app (Dockerfile build arg / docker-compose `args`). Until it is set, donate buttons show "Donations coming soon".

Tier names, suggested amounts and copy live in [`apps/web/lib/donate.ts`](apps/web/lib/donate.ts). Donating never unlocks anything — every user gets the same app.

---

## Working on the web app

- **Design tokens** live in [`apps/web/app/globals.css`](apps/web/app/globals.css) and are exposed as Tailwind utilities (`bg-surface`, `text-fg-2`, `border-line`, `bg-primary`, `text-positive`, `bg-gold`, `text-heart`…). Use these instead of raw palette colours so both themes keep working.
- **Building blocks** in [`components/ui/kit.tsx`](apps/web/components/ui/kit.tsx): `PageHeader`, `SectionHeader`, `StatCard` (with count-up), `EmptyState`, `Skeleton`, `SegmentedControl`, `ProgressBar`, `IconTile`, `Logo`, `AnimatedValue`, `RevealOnScroll`. Primitives (Button, Card, Input/Field, Select, Dialog — a bottom sheet on phones, Tabs, Switch, Table, Badge) are in `components/ui/`.
- **Motion utilities:** `.stagger` (cascade list children), `.lift` (hover lift), `.reveal` (scroll reveal), `.heartbeat`; pages fade in section by section automatically.
- **Guided tour:** steps are in [`components/ProductTour.tsx`](apps/web/components/ProductTour.tsx). Mark a section with `data-tour="<id>"` and reference it from a step. If the element isn't on screen the step falls back to a centred card. Completion is stored per user (`users.tour_completed_at`, `POST /v1/users/me/tour`).
- **Live refresh:** call `useLedgerRefresh(reload)` on pages showing transaction data so they update after a Quick Log.
- Note: this repo uses Next.js 16 — see [`apps/web/AGENTS.md`](apps/web/AGENTS.md).

---

## Deployment

- **Coolify (recommended):** [coolify_deployment_guide.md](coolify_deployment_guide.md)
- **Plain VPS with Docker Compose + Nginx:** [production_deployment_guide.md](production_deployment_guide.md) and [`deploy.sh`](deploy.sh)

Before the first production start, set at least: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `WEB_URL`, `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`, strong `POSTGRES_*` credentials, and optionally `NEXT_PUBLIC_DONATE_URL`.
