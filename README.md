# 💎 Ledger — Payday-Anchored Personal Finance & Cashflow Workspace

**Ledger** is a modern, privacy-focused personal finance application built on a monorepo architecture. Designed around a **payday-anchored envelope budgeting model**, Ledger eliminates third-party bank connections in favor of intentional, zero-based cashflow management, multi-currency precision, and real-time safe-to-spend metrics.

---

## ✨ Key Features

### 🌍 1. Dynamic Global Currency Management
- **Multi-Currency Support**: Switch base currency seamlessly across **150+ world currencies** (`USD`, `EUR`, `GBP`, `INR`, `CAD`, `JPY`, etc.).
- **Global Context Synchronization**: Instant app-wide rendering of currency symbols (`$`, `€`, `£`, `₹`) and locale formatting without full page reloads.
- **Integer Minor-Unit Precision**: Store all financial balances as integer minor units (`BigInt`) to prevent IEEE 754 floating-point rounding errors.

### 📅 2. Payday-Anchored Envelope Budgeting
- **Payday Alignment**: Budget cycles anchor to user payday schedules (e.g. 1st or 25th of every month).
- **Safe-To-Spend Calculation**: Real-time formula computing clear discretionary balance:
  $$\text{Safe To Spend} = \text{Baseline Income} - \text{Debt Servicing Obligations} - \text{Budget Envelope Allocations}$$
- **Envelope Rollovers**: Allocate income across essential & discretionary categories with optional period rollover capabilities.

### 💳 3. Transaction Ledger & Flexible Filters
- **Inline Quick Add & Keyboard Shortcuts**: Fast entry using `Ctrl+N` or inline quick-add row.
- **Multi-Filter Workspace**:
  - **Payday Cycle Preset**: 1-click filter for the active payday period.
  - **Flexible Timeframes**: `This Month`, `Last 30 Days`, `This Quarter`, `This Year`, `Custom Date Range`, `All Time`.
  - Filter by Account Envelope, Category Taxonomy, or Transaction Type (`Income` vs `Expense`).

### 🏷️ 4. Taxonomy & Category Management
- **Static System Base**: Pre-seeded immutable default categories (Housing, Utilities, Food, Salary, etc.).
- **User Customization**: Add, rename, edit, or color-code user-specific categories and nested subcategories.

### 📉 5. Debt Servicing & Payoff Strategies
- **Snowball vs Avalanche**: Live side-by-side comparison of debt payoff strategies (psychological quick wins vs. interest minimization).
- **Payoff Timelines**: Calculates estimated settlement dates and total interest saved.

### 🔄 6. Recurring Commitments & Subscriptions
- Track memberships, recurring bills, and auto-renewals with monthly burn rate metrics.

---

## 🏗️ Architecture & Monorepo Structure

Built using **pnpm workspaces** and **Turborepo**:

```
ledger/
├── apps/
│   ├── web/               # Next.js 14 (App Router), Vanilla/Tailwind CSS, Framer Motion, Lucide Icons
│   └── api/               # Fastify backend API server with Zod schema validation & JWT auth
└── packages/
    ├── core/              # Shared domain logic, integer money arithmetic, static currencies & categories
    └── db/                # Drizzle ORM schema, PostgreSQL migrations, and database seed scripts
```

---

## 🚀 Getting Started & Local Development

### Prerequisites
- **Node.js**: `v18.0.0` or higher
- **pnpm**: `v8.0.0` or higher
- **PostgreSQL**: Local or hosted instance (e.g. Supabase, Docker, Neon)

### 1. Installation

Clone the repository and install workspace dependencies:

```bash
git clone https://github.com/ajeesh-s/ledger.git
cd ledger
pnpm install
```

### 2. Environment Setup

Create `.env` files in `apps/api` and `apps/web` (refer to `.env.example`):

**`apps/api/.env`**:
```env
PORT=3001
NODE_ENV=development
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ledger"
JWT_SECRET="your-super-secret-jwt-key"
```

**`apps/web/.env`**:
```env
NEXT_PUBLIC_API_URL="http://localhost:3001"
```

### 3. Database Migration & Seeding

Run Drizzle database migrations and populate default currencies, category taxonomies, and demo transactions:

```bash
pnpm db:migrate
pnpm db:seed
```

### 4. Running Locally

Start the development servers for all workspace apps concurrently:

```bash
pnpm dev
```

- **Frontend App**: `http://localhost:3000`
- **Backend API**: `http://localhost:3001`

---

## 🛠️ Available Scripts

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Start development servers for Next.js frontend and Fastify API |
| `pnpm build` | Build production bundles across all packages |
| `pnpm db:migrate` | Execute Drizzle ORM migrations |
| `pnpm db:seed` | Seed default categories, currencies, and demo user data |
| `pnpm typecheck` | Run TypeScript type checks across all monorepo packages |

---

## 🔒 Design Philosophy

- **No Third-Party Bank Scrapes**: Eliminates broken API connections, credential sharing, and delayed syncs.
- **Integer Storage**: Amounts stored as integer minor units (`1000` = `$10.00`) to guarantee mathematical correctness.
- **Calm UX**: Modern visual design featuring HSL palette tokens, smooth micro-animations, and minimal noise.

---

## 📄 License

Distributed under the MIT License. See `LICENSE` for details.
