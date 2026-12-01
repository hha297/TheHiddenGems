# Component synchronization (Web ↔ Mobile)

## Shared sources of truth

| Concern | Package / location |
|---|---|
| Colors, spacing, radii, typography, shadows, themes | `@hiddengems/design-tokens` |
| Translation keys & locales (`en`, `fi`, `sv`, `vi`) | `@hiddengems/i18n` |
| Place categories | `@hiddengems/categories` |
| Validation & env schemas | `@hiddengems/schemas` |
| Domain types | `@hiddengems/types` |
| Map style IDs, geocoding helpers, camera defaults | `@hiddengems/api/mapbox` |
| Password rules / strength | `@hiddengems/core` (`evaluatePassword`, etc.) |
| Auth pages (web) | `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/verify-email` — see `docs/AUTH_SETUP.MD` |

## Icons

- Web: `lucide-react`
- Mobile: `lucide-react-native`
- Use the same Lucide icon names on both platforms. Do not mix icon libraries.

## Platform components

| Pattern | Web | Mobile |
|---|---|---|
| Buttons / icon buttons | Radix Slot + CVA (`apps/web/components/ui`) | Pressable + shared tokens |
| Dialogs / sheets | Radix Dialog / Popover | Native Modal / bottom sheet (later) |
| Map rendering | Mapbox GL JS (`DiscoveryMap`) | `@rnmapbox/maps` (`MapCanvas`) |

Platform implementations may differ internally. Visual tokens, category slugs, form schemas, and i18n keys must stay aligned.

## When changing something

1. **Token change** → update `@hiddengems/design-tokens`, then verify web CSS variables and mobile `theme` adapter.
2. **New UI string** → add keys to all four locales in `@hiddengems/i18n`.
3. **New category** → update `@hiddengems/categories` and Supabase seed/bootstrap.
4. **Validation rule** → update `@hiddengems/schemas` only; apps consume the schema.
5. **Map interaction contract** → update shared types / `@hiddengems/api/mapbox`, then adapt both map components.
