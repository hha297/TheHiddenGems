# Agent / contributor guidelines

## Architecture

- Monorepo: `apps/*` (web, mobile) + `packages/*` (shared) + `supabase/`
- Supabase is the source of truth for data and auth.
- Share domain logic, types, schemas, and API contracts — not UI components across web/native by default.
- Design tokens live in `@hiddengems/design-tokens` and must follow `docs/DESIGN.MD`.

## Package ownership

| Package | Own |
| --- | --- |
| `@hiddengems/core` | Framework-free domain utilities |
| `@hiddengems/types` | Domain / API TypeScript types |
| `@hiddengems/schemas` | Zod validation |
| `@hiddengems/api` | Supabase / Mapbox / Cloudinary boundaries + contracts |
| `@hiddengems/design-tokens` | Colors, type, space, radii, theme |
| `@hiddengems/config` | ESLint / TS shared config |

## Rules

1. Do not expose service-role keys to clients.
2. Do not bypass RLS with client-side checks alone.
3. Keep Place and Post as separate entities.
4. Prefer MapProvider abstractions over scattering Mapbox APIs.
5. Cloudinary uploads must be signed / constrained — no unrestricted public upload credentials.
6. Do not invent full product features during infrastructure work.
7. Prefer maintainability over clever abstraction.

## Docs priority

When docs conflict with scaffolding preferences, prefer explicit decisions in `docs/TECH_STACK.MD`, `docs/DESIGN.MD`, and `docs/BUSINESS_PLAN.MD`.
