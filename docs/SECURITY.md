# Security Expectations — The Hidden Gems

## Principles

1. **Supabase is the source of truth** for auth and application data.
2. **Never expose the service-role key** to web, mobile, or any public client.
3. **Never rely solely on frontend authorization.** Row Level Security (RLS) enforces access in PostgreSQL.
4. **All user-owned resources** must include ownership columns and matching RLS policies.
5. **Public vs private content** is controlled by explicit `status` / `visibility` fields, not by omitting policies.

## Keys

| Key | Where it may live | Purpose |
| --- | --- | --- |
| Publishable / anon key | Web (`NEXT_PUBLIC_*`), Mobile (`EXPO_PUBLIC_*`) | Authenticated and anonymous client access under RLS |
| Service-role key | Server-only (Edge Functions, CI, trusted admin tools) | Bypass RLS for privileged operations |
| Mapbox public token | Clients | Map rendering and search |
| Cloudinary API secret | Server-only | Signed uploads and admin media operations |

## Media uploads

- Prefer **signed uploads** via Edge Functions or server routes.
- Do not use unrestricted unsigned Cloudinary credentials in production clients.
- Store only media **metadata** in Supabase; assets live in Cloudinary.

## Moderation

- `moderation_status` fields exist on places and posts for trust workflows.
- The `reports` table captures user reports; triage tools must use privileged server access.
- Do not grant clients policies that update moderation status.

## Spatial data

- Place locations use `geography(Point, 4326)` with a GiST index.
- Viewport queries should use bounded result sets (`places_in_viewport`).
- Validate coordinates server-side (and via shared Zod schemas on clients).
