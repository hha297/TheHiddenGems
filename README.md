# The Hidden Gems

Global place-discovery and community platform.

This repository is a **pnpm + Turborepo** monorepo with:

- **Web** — Next.js (App Router) at `apps/web`
- **Mobile** — Expo + Expo Router at `apps/mobile`
- **Shared packages** — domain types, Zod schemas, API boundaries, design tokens
- **Supabase** — Auth, PostgreSQL, PostGIS, RLS migrations in `supabase/`

Product and architecture source of truth:

- [`docs/BUSINESS_PLAN.MD`](./docs/BUSINESS_PLAN.MD)
- [`docs/DESIGN.MD`](./docs/DESIGN.MD)
- [`docs/TECH_STACK.MD`](./docs/TECH_STACK.MD)
- [`docs/WEB_MVP_ROADMAP.md`](./docs/WEB_MVP_ROADMAP.md) — web MVP status & execution plan
- [`docs/IMPLEMENTATIONS.MD`](./docs/IMPLEMENTATIONS.MD) — detailed implementation inventory
- [`AGENTS.md`](./AGENTS.md) — contributor / security guardrails

## Prerequisites

- Node.js 20+
- [pnpm](https://pnpm.io/) 10+
- (Optional) [Supabase CLI](https://supabase.com/docs/guides/cli)
- (Optional) Expo development build tooling for Mapbox on mobile

## Setup

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local
cp apps/mobile/.env.example apps/mobile/.env
```

Fill in Supabase, Mapbox, and Cloudinary public values. Never commit real secrets.

## Commands

```bash
pnpm install
pnpm dev              # all apps (via Turborepo)
pnpm dev:web          # Next.js on http://localhost:3000
pnpm dev:mobile       # Expo dev server
pnpm typecheck
pnpm lint
pnpm test
pnpm build            # packages + apps
pnpm build:web
```

Build shared packages first when working on types/tokens:

```bash
pnpm exec turbo run build --filter="./packages/*"
```

## Mapbox notes

- **Web:** Mapbox GL JS — works once `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` is set.
- **Mobile:** `@rnmapbox/maps` requires a **development build** (EAS). Standard Expo Go does not include the native module. Set `MAPBOX_DOWNLOADS_TOKEN` for native SDK downloads.

## Supabase

Production project ref: `dwcemmcjvqfrewjxkzsf` (`https://dwcemmcjvqfrewjxkzsf.supabase.co`).

```bash
# Local
supabase start
supabase db reset   # applies migrations + seed

# Link + push schema to production (account must own the project)
pnpm db:link
npx supabase db push
```

Generate database types (after linking a project):

```bash
supabase gen types typescript --local > packages/types/src/database.generated.ts
```

## Deployment targets

| Surface | Target |
| --- | --- |
| Web | Vercel |
| Mobile | Expo EAS |
| Backend | Supabase |

Python/FastAPI services are intentionally deferred until a concrete workload requires them.
