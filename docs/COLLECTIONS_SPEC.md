# Collections v1

Curated lists of existing Places — personal library, public sharing, and map filtering.

## Scope

- Create / edit / delete own collections
- Add / remove / reorder places (no new Place records)
- Visibility: `private` | `unlisted` | `public` (owner UI currently exposes private/public only)
- Save another user’s **public** collection (`saved_collections`)
- Shareable URL: `/collections/[id]`
- Open on map: `/?collection=<id>`

Out of scope: collection likes/comments, collaboration, copy/follow, monetization.

## Data model

### `collections`

Existing columns plus:

| Column | Notes |
| --- | --- |
| `visibility` | enum `private` \| `unlisted` \| `public` |
| `cover_image_url` | optional Cloudinary URL |
| `is_public` | kept in sync with `visibility = public` via trigger |

### `collection_places`

`(collection_id, place_id)` + `sort_order` + `added_at`

### `saved_collections`

`(user_id, collection_id)` — only public collections; cannot save own.

### Discovery columns (migration `…000025`)

| Column | Notes |
| --- | --- |
| `featured_at` | Admin/service curation only (privilege trigger) |
| `save_count` | Denormalized from `saved_collections` |
| `published_at` | Set when visibility first becomes `public` |

### RPC

`collection_map_places(p_collection_id uuid)` — place rows for map filter (security invoker / RLS).

`browse_collections(...)` — paginated **public-only** discovery (excludes private + unlisted).

`browse_collection_country_facets(...)` — country facet counts for filters.

## Permissions (RLS)

| Actor | Read | Write places / meta | Save |
| --- | --- | --- | --- |
| Owner | all own | yes | n/a |
| Authenticated / anon | `public` + `unlisted` | no | public only (auth) |
| Others | never `private` | no | — |

Frontend auth is not sufficient — policies enforce access.

Middleware allows guest access to `/collections/[uuid]` (index `/collections` still protected).

## Routes

| Route | Purpose |
| --- | --- |
| `/collections` | Public collections discovery (search, themes, sort) |
| `/profile?tab=collections` | Created + saved library (My Collections) |
| `/collections/[id]` | Detail, edit, share, save, add/reorder |
| `/users/[username]?tab=collections` | Creator’s public collections |
| `/?collection=<id>` | Map filter deep link |

Mobile: `collections/index` discovery + `collections/[id]` detail (read/share).

## Map integration

1. Detail → **Open on map** → `/?collection=<id>`
2. `DiscoveryShell` loads collection meta + `collection_map_places`
3. Injects places, flies to the **first** place in collection order, filters markers by place id set
4. Draws Mapbox Directions polylines between consecutive places (walking ≤ ~1.8 km = dashed; longer = driving solid)
5. Chip: `Showing: {name} (count) ×` clears the filter + route lines
6. Category / search / advanced filters still apply on top

Does not replace viewport loading; collection places are merged into marker data.

## User flows

1. **Create** — Profile → Collections → name → detail  
2. **Add places** — search existing places on detail (no create-place)  
3. **Reorder** — drag-and-drop on owner detail  

4. **Visibility** — private / unlisted / public  
5. **Share** — copy link / Web Share API  
6. **Save** — visitor on public collection → Saved collections section  
7. **Map** — Open on map → filtered markers → clear chip  

## Local testing

```bash
pnpm install
pnpm db:link   # project dwcemmcjvqfrewjxkzsf
pnpm db:push
pnpm dev:web
```

Open:

- `/profile?tab=collections`
- `/collections/<id>`
- `/?collection=<id>`

Use two accounts for public save / private denial checks.

## Known limitations

- Cover is a single URL field (not `media.owner_type = collection`)
- Mobile app has no Collections UI yet
- Unlisted collections are readable by anyone with the link (by design)
- Native HTML5 drag-and-drop (no touch polyfill yet)
