# Calm Coins — web app

Next.js 16 (App Router) + React 19 + Tailwind CSS v4 front end for Calm Coins.

```bash
pnpm dev        # from the repo root: web on :3000 + API on :4000
pnpm --filter web build
pnpm --filter web test
```

- Routes: `app/page.tsx` (landing), `app/(auth)/*` (login, signup), `app/(app)/*` (signed-in app: dashboard, transactions, budget, accounts, debts, subscriptions, insights, settings, support, admin).
- App shell, navigation and the guided tour: `components/AppShellNavigation.tsx`, `components/ProductTour.tsx`.
- Design tokens: `app/globals.css`. Shared building blocks: `components/ui/kit.tsx` and `components/ui/*`.
- Donations config: `lib/donate.ts` (+ `NEXT_PUBLIC_DONATE_URL` at build time).

See the [root README](../../README.md) for architecture, environment variables, design conventions and deployment.
This repo uses Next.js 16, which has breaking changes from earlier versions — see [AGENTS.md](AGENTS.md).
