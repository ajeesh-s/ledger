# Calm Coins

**Calm, payday-to-payday budgeting. Free forever — no ads, no bank connection, no data selling.**

Calm Coins is a personal finance app built around one question: *how much is safe to spend until my next payday?* You log income and spending yourself (in seconds), give each pay cycle's money a job in budget envelopes, plan your way out of debt and keep an eye on recurring bills. Every feature is free for everyone; the project is supported by optional donations.

---

## Features

| Area | What it does |
| --- | --- |
| **Dashboard** | *Safe to spend* (monthly income − debt minimums − budgeted envelopes), today / week / month / pay-cycle / custom stats, spending by category, recent activity, recurring bills. |
| **Transactions** | Quick Log from anywhere (press **N**, or the **+** button on mobile), search, filters (type, account, category, pay cycle, custom dates), day-grouped ledger with daily totals, edit/delete, CSV export, repeat-as-bill. |
| **Statement import** | Import any bank's Excel (`.xlsx`, `.xls`) or CSV export: map columns (auto-detected), review and fix every row, then save all at once — see [Importing bank statements](#importing-bank-statements). |
| **Budget** | Pay cycles anchored to your payday (1st–28th). Envelopes per category with progress bars, overspent alerts, roll-over, "Suggest amounts". |
| **Accounts** | Everyday, bills, savings… balances per account and transfers between them. |
| **Debts** | Avalanche vs Snowball comparison, extra-payment simulator, debt-free date, log payments. |
| **Subscriptions** | Recurring bills ordered by next charge, monthly & yearly cost, pause, mark paid. |
| **Insights** | Plain-language tips about your spending. |
| **Settings** | Profile, base currency (150+), payday, usual income, categories, light/dark/system theme. |
| **Guided tour** | 15-step spotlight tour of the real app. Offered once on each user's first sign-in; replay any time from **Take a tour** (sidebar) / **Tour** (mobile header). |
| **Support & donations** | PayPal donations (Smart Buttons: PayPal or card) from the in-app Support page and the public `/donate` page — see [Donations](#donations). |
| **Report a problem** | Users report bugs, confusing moments or ideas from anywhere (sidebar, account menu, mobile *More*). The page, browser, screen size and theme are attached (and shown to the user first). They follow status and replies under **My reports** (`/reports`). |
| **Backoffice** | Super Admin area at `/admin`: users, roles, feature modules, usage stats — and **Reported issues** (`/admin/issues`): filter, search, prioritise, reply and resolve reports, with an open-count badge in the sidebar. |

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
| `BETTER_AUTH_URL` | api | `http://localhost:3000` (dev) | Your **website** address (e.g. `https://www.calmcoins.com`) — not the API host. Sign-in and email links go through the website. |
| `WEB_URL` | api | `http://localhost:3000` | Allowed CORS origin. |
| `API_PORT` / `API_HOST` | api | `4000` / `0.0.0.0` | |
| `SUPERADMIN_EMAIL` | api | `admin@ledger.com` | Super Admin created on first start. |
| `SUPERADMIN_PASSWORD` | api | `password123` (dev only) | **Required in production** (≥ 12 chars). Applied only when the admin is first created. |
| `RATE_LIMIT_MAX` | api | `100` | Requests per minute per IP. Raise only for local e2e runs. |
| `BREVO_API_KEY` | api | — | Brevo API key (`xkeysib-…`). When set, verification emails are sent through Brevo. |
| `EMAIL_PROVIDER` | api | `console` without a key | `brevo` or `console` (console prints emails and their links to the API log). |
| `EMAIL_FROM` / `EMAIL_FROM_NAME` | api | `noreply@calmcoins.com` / `Calm Coins` | Sender — must be verified in Brevo. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | api | — | Turns on "Continue with Google" (see [Google sign-in](#google-sign-in)). The button is hidden while unset. |
| `TRUST_PROXY` | api | `loopback,linklocal,uniquelocal` | Which proxies may set `X-Forwarded-For` (client IP for rate limits). The default trusts only private networks (Traefik/Docker). |
| `LOG_LEVEL` | api | `info` | |
| `API_INTERNAL_URL` | web (server) | `http://localhost:4000` dev / `http://api:4000` prod | Target of the `/v1` and `/api/auth` rewrites. |
| `NEXT_PUBLIC_API_URL` | web (build) | — | Public API URL (build-time). |
| `NEXT_PUBLIC_APP_URL` | web (build) | `https://www.calmcoins.com` in prod | Canonical site address for SEO metadata, sitemap and link previews. |
| `NEXT_PUBLIC_CONTACT_EMAIL` | web (build) | `support@calmcoins.com` | Shown on the privacy and terms pages. |
| `NEXT_PUBLIC_UMAMI_SRC` / `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | web (build) | — | Optional cookie-less [Umami](https://umami.is) analytics. Nothing loads while unset. |
| `NEXT_PUBLIC_UMAMI_DOMAINS` | web (build) | — | Optional: only count visits on these hostnames (e.g. `www.calmcoins.com`). |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | web (build) | — | Google Search Console verification code (HTML-tag method). |
| `NEXT_PUBLIC_PAYPAL_CLIENT_ID` | web (build) | `test` sandbox in dev, unset in prod | PayPal **Live** REST client ID for in-page donation buttons. |
| `NEXT_PUBLIC_PAYPAL_ME_LINK` | web (build) | `https://paypal.me/ajeeshsathyan` | PayPal.me page used as fallback and direct link. |
| `NEXT_PUBLIC_DONATE_URL` | web (build) | *(unset → PayPal.me link)* | Optional override for plain donate links (Ko-fi, Buy Me a Coffee…). |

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

## Importing bank statements

**Transactions → Import statement** (`/transactions/import`) brings in transactions from any bank without a bank connection:

1. **Upload** — pick the account and an Excel (`.xlsx`, `.xls`, `.ods`) or CSV/TXT file (≤ 10 MB). The file is parsed **in the browser** with [SheetJS](https://sheetjs.com) (loaded on demand, installed from the official SheetJS CDN — the npm `xlsx` package is outdated and vulnerable). Nothing is uploaded until you save.
2. **Match columns** — the header row (banks often put account details above the table), date column, description column(s), amount column *or* separate money-out/money-in columns, date order (day/month vs month/day), number format (`1,234.56` vs `1.234,56`) and sign convention are detected from header names in several languages and from the data. A live preview shows how rows will be read.
3. **Review & save** — every row is validated with the same rules as the rest of the app (real date, non-zero amount with the account currency's decimals, description ≤ 500 chars). Rows with problems are listed under *Needs fixing* and can be edited inline or excluded. Rows already in the account (same date, amount and description) are flagged and excluded; repeats within the file are flagged for a check. Categories are suggested from your earlier transactions with the same merchant. **Save all** stays disabled until every included row is valid, then shows a summary before saving.

Saving calls `POST /v1/transactions/import` (≤ 5,000 rows): the server re-validates everything, checks the account and categories belong to the user, and writes all rows in **one database transaction** — all or nothing. Each row carries a stable `clientId` (unique per user), so retrying an import never creates duplicates.

Parsing and validation live in [`apps/web/lib/import/statement.ts`](apps/web/lib/import/statement.ts) (unit-tested with Swedish, UK, US, German and Excel layouts).

---

## Email verification

New accounts must confirm their email before they can sign in (Better Auth `requireEmailVerification`).

1. Sign-up sends a branded confirmation email and shows **Check your inbox** (resend after 60 s).
2. The link (valid 24 h) goes to `/api/auth/verify-email`, verifies the account, signs the user in and lands on `/email-verified` → dashboard (the first-login tour starts there).
3. Signing in before confirming shows **Confirm your email first** with a resend button; expired or used links offer a fresh link.

Emails are sent the same way as in the MockPrepAI project: Brevo's transactional HTTPS API (`api.brevo.com/v3/smtp/email`), which avoids blocked SMTP ports on VPS hosts. Without `BREVO_API_KEY` the API runs in **console mode** and prints each email's links to its log — handy in development. In **production without a Brevo key, verification is switched off** (new users can sign in straight away, and the log says so) — otherwise nobody could ever confirm. Templates live in `apps/api/src/email/`.

Super admins can see who is verified in **Backoffice → Users** (Email column, *Unverified* filter) and **verify a user manually** (`PATCH /v1/admin/users/verify`) — e.g. when the email never arrives.

Accounts that existed before verification was introduced were marked verified **once** (`app_migrations` key `2026-10-email-verification-grandfather`), so nobody was locked out. The Super Admin is created verified.

---

## Google sign-in

Optional "Continue with Google" on the sign-in and sign-up pages (Better Auth social provider). Google accounts arrive already verified, so they skip the email step.

1. [Google Cloud Console](https://console.cloud.google.com/apis/credentials) → **Create credentials → OAuth client ID** → *Web application*.
2. **Authorised JavaScript origins:** `https://www.calmcoins.com`. **Authorised redirect URI:** `https://www.calmcoins.com/api/auth/callback/google` (it is built from `BETTER_AUTH_URL`, so that must be the website address).
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on the **api** service and redeploy. The web app asks `GET /v1/auth-config` whether to show the button, so no web rebuild is needed.
4. On the OAuth consent screen, publish the app ("In production"), otherwise only test users can sign in.

---

## Try the demo

"Try the demo" (landing page, sign-in/sign-up pages, tool pages) calls `POST /v1/demo`, which creates a throwaway account on the reserved `@demo.calmcoins.invalid` domain, fills it with a month of realistic sample data and signs the visitor in. Demo accounts can't change their email or password, are hidden from the Backoffice user list and stats, and are deleted with all their data 24 hours after creation (checked on startup and hourly). Code: [`apps/api/src/routes/v1/demo.ts`](apps/api/src/routes/v1/demo.ts).

---

## SEO, public tools and analytics

- **Public pages:** `/`, `/tools` with the free [debt payoff calculator](apps/web/app/tools/debt-payoff-calculator) and [safe-to-spend calculator](apps/web/app/tools/safe-to-spend-calculator) (no sign-in, built on `@ledger/core`), `/donate`, `/privacy`, `/terms`. Each has its own title, description, canonical URL and Open Graph tags; tools add FAQ structured data and the landing page adds `WebApplication` data.
- **Generated files:** `robots.txt` (keeps the app and API out of search results), `sitemap.xml`, `manifest.webmanifest` and the social preview image (`opengraph-image`). The signed-in app is `noindex`.
- **Search Console:** add the property for `https://www.calmcoins.com`, choose the HTML-tag method, put the code in `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, rebuild the web app, verify, then submit `https://www.calmcoins.com/sitemap.xml`.
- **Analytics (optional, Umami):** cookie-less, so no consent banner is needed. Either use Umami Cloud's free tier or deploy Umami as a Coolify one-click service, add the website, and set `NEXT_PUBLIC_UMAMI_SRC` (the `script.js` URL) and `NEXT_PUBLIC_UMAMI_WEBSITE_ID` as web build variables. Besides page views, [`lib/analytics.ts`](apps/web/lib/analytics.ts) sends a few anonymous events (`signup_submitted`, `signup_completed`, `email_verified`, `demo_started`, `transaction_logged`, `statement_imported`, `tour_completed`/`tour_skipped`, `donate_clicked`, `issue_reported`, `tool_used`). No amounts, names or emails are ever sent.

---

## Issue reports

- **Users:** `POST /v1/issues` (type `bug` | `confusing` | `idea`, title 3–120 chars, details 10–5000 chars, page path, a small allow-listed device context) — limited to 10 reports per 15 minutes; `GET /v1/issues/mine` lists their own reports with status and the admin's reply.
- **Admins:** `GET /v1/admin/issues?status=active|open|in_progress|resolved|closed|all&type=&search=` (with reporter name/email and per-status counts) and `PATCH /v1/admin/issues/:id` (`status`, `priority` low/normal/high/urgent, `adminNote` ≤ 2000 chars — shown to the reporter). Resolving/closing records who and when.
- Stored in the `issue_reports` table (created additively on startup). Text is stored and rendered as plain text.
- Admin access is granted by **role** (`admin` / `super_admin`) only — never by email address.

---

## Donations

Calm Coins is free; donations keep it running. Payments use **PayPal** (the same integration as the my-calc project, via `@paypal/react-paypal-js`):

- **Where:** the in-app **Support** page (`/support`) and the public **`/donate`** page (no sign-in; landing-page tier cards link to `/donate?amount=N`).
- **How:** pick a tier (☕ $3 · 🍕 $10 · 📱 $25 · 💻 $50) or a custom amount ($1–$10,000), then pay with PayPal or a debit/credit card in-page (PayPal Smart Buttons, order created and captured client-side, `intent: CAPTURE`, USD).
- **Fallback:** if no client ID is configured, or the PayPal script is blocked (e.g. by an ad blocker), donors get a "Donate $N with PayPal" button that opens your PayPal.me link with the amount pre-filled.
- **Privacy/performance:** the PayPal SDK is loaded only on those two pages, never elsewhere in the app. Card details never touch Calm Coins.
- **Setup:** create a *Live* REST app at [developer.paypal.com](https://developer.paypal.com) → Apps & Credentials and set `NEXT_PUBLIC_PAYPAL_CLIENT_ID` (and `NEXT_PUBLIC_PAYPAL_ME_LINK` if yours differs) as **build-time** variables of the web app. Local dev uses PayPal's public sandbox client (`test`) automatically, so no real money moves.
- Donations aren't recorded in the Calm Coins database — PayPal's dashboard is the record. Tier names, amounts and copy live in [`apps/web/lib/donate.ts`](apps/web/lib/donate.ts); the widget is [`components/DonateWidget.tsx`](apps/web/components/DonateWidget.tsx). Donating never unlocks anything.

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

Before the first production start, set at least: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `WEB_URL`, `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`, strong `POSTGRES_*` credentials, and for in-page PayPal donations `NEXT_PUBLIC_PAYPAL_CLIENT_ID` (web build argument). Optional: `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, the Umami variables and `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`.
