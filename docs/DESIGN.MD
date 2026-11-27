# The Hidden Gems — Design System

> **Design direction:** Modern Nature Editorial  
> **Product principle:** Mobile-first design, web-accessible product, native mobile experience.  
> **Reference influence:** PostHog's warm editorial canvas and disciplined hierarchy, adapted for a photography-led, map-centric discovery community. This is an original system for The Hidden Gems, not a reproduction of PostHog's brand.

## Overview

The Hidden Gems is a community-powered place-discovery product. Its interface should make the world feel interesting, approachable, and worth exploring. The visual system combines a warm editorial atmosphere with clear product usability: photography leads, maps provide context, and community contributions give places meaning.

The design should feel modern, calm, curious, and human — not like a fintech dashboard, booking marketplace, corporate directory, or generic travel template.

The system uses a warm off-white canvas (`{colors.canvas}` — `#F3F2EA`), deep forest green (`{colors.primary}` — `#174C3C`) for primary actions and brand emphasis, olive-charcoal text (`{colors.ink}` — `#242820`), and a restrained nature-lime accent (`{colors.accent}` — `#A8D96C`). White cards sit above the warm canvas where separation is useful. Photography is a core part of the interface, not decoration.

The product has two connected but distinct visual modes:

- **Discovery mode:** map-led exploration, search, filters, nearby places, and result previews. Controls must remain legible over a visually complex map.
- **Editorial/content mode:** image-led place pages, posts, reviews, contributor profiles, and curated collections. Layout should give photography and useful context room to breathe.

The same design language applies across web and mobile, but layouts and interaction patterns are platform-specific. Web can use persistent side panels, wider grids, hover affordances, and split map/list layouts. Mobile prioritizes one-handed reach, bottom navigation, bottom sheets, touch-friendly controls, and native camera/location interactions.

### Key Characteristics

- Warm ivory canvas (`#F3F2EA`) rather than pure white as the default page background.
- Deep forest green (`#174C3C`) is the primary brand/action color; nature lime (`#A8D96C`) is a supporting accent, not a second competing CTA color.
- Manrope is the default typeface for interface and headings; optional editorial serif use is limited to campaign/editorial moments.
- Photography-led cards and place pages; images should feel authentic and varied rather than stock-like.
- Minimal borders: use spacing, surface contrast, and hierarchy first; use hairlines where boundaries aid comprehension.
- Moderate corner radii (8–16px) for cards and controls; avoid both sharp enterprise geometry and excessive pill-shaped UI.
- Map UI uses restrained surfaces, clear selected states, and a small consistent set of marker styles.
- No decorative gradients, glassmorphism, heavy shadows, or ornamental illustrations that compete with place photography.
- Accessibility, readable contrast, and clear interactive states take precedence over aesthetic subtlety.

## Colors

### Brand & Accent

- **Forest Green** (`{colors.primary}` — `#174C3C`): primary CTA, selected navigation, active controls, key brand moments.
- **Forest Green Hover** (`{colors.primary-hover}` — `#123D30`): hover/pressed state for primary actions.
- **Forest Green Soft** (`{colors.primary-soft}` — `#E2ECE6`): selected filters, subtle highlighted surfaces, selected navigation backgrounds.
- **Nature Lime** (`{colors.accent}` — `#A8D96C`): restrained accent for small highlights, saved/positive moments, selected map indicators where contrast is sufficient. Do not use for long text or large areas by default.
- **Nature Lime Soft** (`{colors.accent-soft}` — `#EDF5DF`): subtle accent backgrounds.
- **Terracotta** (`{colors.accent-warm}` — `#C9784E`): optional secondary accent for editorial details or selected category illustrations. Use sparingly; never as a second primary CTA.

### Surface

- **Canvas** (`{colors.canvas}` — `#F3F2EA`): default page background.
- **Surface** (`{colors.surface}` — `#FFFFFF`): cards, menus, sheets, popovers, and floating map controls.
- **Surface Soft** (`{colors.surface-soft}` — `#E9EAE1`): secondary buttons, filter trays, subdued input fills, and grouped controls.
- **Surface Muted** (`{colors.surface-muted}` — `#E5E8DD`): low-emphasis panels and selected neutral states.
- **Surface Dark** (`{colors.surface-dark}` — `#242820`): dark overlays, image scrims, and dark-mode foundations where explicitly defined.
- **Border** (`{colors.border}` — `#D9DCD1`): subtle card/input boundaries and structural separators.
- **Border Strong** (`{colors.border-strong}` — `#B9BFB2`): focused or more prominent boundaries when a surface edge must be clear.
- **Overlay** (`{colors.overlay}` — `rgba(20, 28, 22, 0.48)`): modal and full-screen overlays.

### Text

- **Ink** (`{colors.ink}` — `#242820`): headings, primary text, navigation, and important labels.
- **Body** (`{colors.body}` — `#4D5148`): standard body copy and descriptions.
- **Muted** (`{colors.muted}` — `#70756A`): metadata, timestamps, secondary labels, and supporting information.
- **Subtle** (`{colors.subtle}` — `#92978B`): low-emphasis metadata and disabled iconography. Do not use for essential text.
- **On Primary** (`{colors.on-primary}` — `#FFFFFF`): text/icons on forest-green primary actions.
- **On Dark** (`{colors.on-dark}` — `#FFFFFF`): text on dark surfaces and image overlays.

### Semantic

- **Success** (`{colors.success}` — `#287A55`) and **Success Soft** (`{colors.success-soft}` — `#E0EFE5`): successful actions, verified/positive states where appropriate.
- **Warning** (`{colors.warning}` — `#A86616`) and **Warning Soft** (`{colors.warning-soft}` — `#F7EEDB`): caution states.
- **Danger** (`{colors.danger}` — `#B83E36`) and **Danger Soft** (`{colors.danger-soft}` — `#F7E4E1`): destructive actions, reporting, and errors.
- **Info** (`{colors.info}` — `#286B8A`) and **Info Soft** (`{colors.info-soft}` — `#E2EFF4`): informational messages.
- **Focus Ring** (`{colors.focus-ring}` — `rgba(23, 76, 60, 0.28)`): visible keyboard/touch focus indicator.

Semantic colors must communicate meaning consistently. Do not use category colors as status colors, and do not assign arbitrary colors to every place category.

### Map Colors

Map styling is controlled primarily by the map style provider, not by the general UI palette. Application overlays should use:

- Forest green for selected place markers and primary map actions.
- White surfaces for floating controls and preview cards.
- Ink/white contrast for marker labels depending on their background.
- A single consistent neutral marker for unselected user-submitted places.
- Category-specific marker colors only if a validated product need emerges; avoid a rainbow map.

Do not recolor the underlying map to force brand colors. Maintain geographic legibility and sufficient contrast between markers, roads, labels, and controls.

## Typography

### Font Family

**Manrope** is the primary typeface for interface text, headings, navigation, and controls. It is modern and friendly without feeling overly geometric or corporate. Use the same family across web and mobile to preserve brand consistency.

Fallback stack: `Manrope` → `Inter` → `-apple-system` → `system-ui` → sans-serif.

Optional editorial serif: **DM Serif Display** may be used for occasional campaign headlines or curated editorial features only. It must not be used for forms, navigation, metadata, map controls, or standard place titles. Do not introduce it until the core interface is stable.

Monospace is reserved for technical/debug content and is not part of the consumer-facing brand system.

### Hierarchy

| Token                     |                       Size | Weight | Line Height | Use                               |
| ------------------------- | -------------------------: | -----: | ----------: | --------------------------------- |
| `{typography.display-xl}` | 56px desktop / 40px mobile |    700 |        1.08 | Landing-page hero only            |
| `{typography.display-lg}` | 40px desktop / 32px mobile |    700 |        1.12 | Major editorial/marketing heading |
| `{typography.heading-xl}` | 32px desktop / 28px mobile |    700 |         1.2 | Main page title                   |
| `{typography.heading-lg}` |                       24px |    700 |        1.25 | Section heading                   |
| `{typography.heading-md}` |                       20px |    650 |         1.3 | Card group / place title          |
| `{typography.heading-sm}` |                       17px |    650 |        1.35 | Compact card title                |
| `{typography.body-lg}`    |                       18px |    400 |        1.55 | Introductory/editorial copy       |
| `{typography.body-md}`    |                       16px |    400 |         1.5 | Default body copy                 |
| `{typography.body-sm}`    |                       14px |    400 |         1.5 | Supporting copy                   |
| `{typography.label-md}`   |                       14px |    600 |        1.35 | Form labels and controls          |
| `{typography.meta}`       |                       12px |    500 |         1.4 | Location, category, timestamps    |
| `{typography.button}`     |                       14px |    650 |           1 | Button labels                     |

Use sentence case for headings and labels. Avoid widespread uppercase text; reserve uppercase or letter-spaced eyebrow labels for rare editorial section markers. Avoid excessive bolding. Hierarchy should come from size, weight, spacing, and content structure.

### Principles

- Prioritize legibility at real mobile sizes.
- Use 16px as the default body size where space allows; do not shrink body copy to fit dense cards.
- Place titles before metadata and keep metadata visually quieter.
- Avoid long all-caps labels.
- Do not use serif typography as a substitute for strong layout hierarchy.
- Use tabular numerals only for values that need column alignment (distances, counts, measurements).

## Layout

### Spacing System

- **Base unit:** 4px; most layout spacing should use multiples of 4 or 8.
- **Tokens:** `{spacing.xxs}` 2px · `{spacing.xs}` 4px · `{spacing.sm}` 8px · `{spacing.md}` 12px · `{spacing.lg}` 16px · `{spacing.xl}` 24px · `{spacing.xxl}` 32px · `{spacing.xxxl}` 48px · `{spacing.section}` 64px desktop / 40px mobile.
- Card padding: 16–20px on mobile, 20–24px on desktop.
- Page gutters: 20px mobile, 32px tablet, 40px desktop; adjust for dense map layouts.
- Keep vertical rhythm consistent. Avoid arbitrary one-off spacing values unless required by a specific composition.

### Content Width

- Main reading/content column: 680–760px maximum.
- Standard web content: 1120–1280px maximum.
- Discovery layouts may use the full available width.
- Map/list split views should allocate enough width to both map and results; do not compress cards until text becomes difficult to scan.
- Place-detail pages should prioritize image quality and readable content over filling every available pixel.

### Grid

- Use a responsive 12-column grid on desktop where useful.
- Use simpler 4- or 6-column structures on tablet.
- Mobile layouts should use a single-column content flow unless a compact horizontal card pattern is more usable.
- Image grids should preserve visual rhythm without making every image the same size.
- Avoid dense dashboard-style grids for consumer discovery screens.

### Surfaces & Elevation

- Use the warm canvas as the default background.
- Use white surfaces for cards, sheets, menus, and floating controls when a distinct layer is needed.
- Prefer spacing and surface contrast over borders.
- Use 1px borders for inputs, clear component boundaries, and states where separation is important.
- Shadows should be subtle and reserved for floating elements such as map controls, popovers, and elevated sheets.
- Avoid stacking multiple nested bordered cards.

## Shape & Elevation

### Corner Radius

| Token            |  Value | Use                                     |
| ---------------- | -----: | --------------------------------------- |
| `{rounded.xs}`   |    4px | Small labels, compact controls          |
| `{rounded.sm}`   |    8px | Inputs, buttons, compact cards          |
| `{rounded.md}`   |   12px | Standard cards, menus                   |
| `{rounded.lg}`   |   16px | Large cards, bottom sheets              |
| `{rounded.xl}`   |   20px | Hero media, large editorial panels      |
| `{rounded.full}` | 9999px | Avatars, badges, circular icon controls |

Use rounded corners consistently. Do not make every element pill-shaped. Large image cards may use 12–20px radii depending on their size and context.

### Shadows

Use elevation sparingly:

- **Low:** subtle separation for cards where needed.
- **Medium:** floating map controls, menus, popovers, and sheets.
- **High:** modal overlays only when the platform convention requires it.

Avoid strong black shadows, colored glows, and decorative shadow stacks. Prefer a soft neutral shadow with low opacity and a short blur.

## Imagery & Media

### Photography

Photography is central to The Hidden Gems. Images should communicate the atmosphere, character, and usefulness of a place.

- Prioritize authentic community photos over generic stock imagery.
- Do not apply heavy filters or brand-color overlays to ordinary place photography.
- Preserve natural colors and recognizable details.
- Use image focal points when cropping; the subject should not be accidentally cut off.
- Avoid using decorative imagery where a real place photo would provide more value.
- Use consistent image treatment across cards, detail pages, and collections without forcing every image into an identical crop.

### Image Ratios

- Place cards: 4:3 or 3:2 depending on layout.
- Editorial/featured content: 16:9 or a larger flexible crop.
- Mobile discovery cards: 4:3 is a good default.
- Avatars: 1:1.
- Gallery images: preserve original aspect ratio where possible.
- Map previews: use a crop that shows recognizable context rather than an arbitrary fixed center.

### Image Overlays

Use dark gradients or scrims only when text must sit directly over an image. Keep the treatment subtle and ensure readable contrast. Do not add overlays to every photo card by default.

### Video

- Video previews should have a clear play affordance.
- Do not autoplay audio.
- Respect reduced-motion and data-saving preferences.
- Use poster frames that communicate the content before playback.
- Keep video controls accessible and consistent with platform conventions.

### Avatars

- Use circular avatars for people and contributors.
- If no avatar exists, use a neutral initial/monogram fallback.
- Do not use random decorative profile illustrations as a default.
- Keep avatar sizes consistent within the same component context.

## Iconography

- Use a consistent outline icon family.
- Prefer simple, recognizable icons over decorative or highly detailed symbols.
- Keep stroke weights consistent.
- Use filled variants only for selected or active states where they improve clarity.
- Do not use emoji as interface icons.
- Every icon-only action must have an accessible label.
- Icons should support text labels, not replace essential instructions.

## Navigation

### Web

- Use a clear top-level navigation structure.
- Keep primary discovery actions easy to reach.
- Use persistent side navigation only when the information architecture justifies it.
- Support desktop map/list split layouts where useful.
- Avoid turning the main experience into an admin-style dashboard.

### Mobile

- Use bottom navigation for the primary app destinations.
- Keep the number of primary destinations limited.
- Prioritize Explore/Map, Search or Discovery, Create, Saved, and Profile based on validated product priorities.
- Place secondary actions in contextual menus or detail screens.
- Respect safe areas and device gesture navigation.
- Use bottom sheets for contextual map interactions rather than forcing every action into a full-screen route.

### Navigation States

- Active navigation should use forest green or a subtle forest-green surface.
- Inactive navigation should use muted text/icons.
- Do not rely on color alone to indicate the active destination.
- Provide clear pressed and focus states.

## Core Product Components

### Place Cards

Place cards are a primary discovery component.

- Lead with a strong place image when available.
- Show the place name clearly.
- Display concise location context and category metadata.
- Show community signals only when meaningful and supported by real data.
- Avoid invented ratings, popularity scores, or verification labels.
- Keep card actions minimal: open, save, or access a contextual menu.
- Make the entire card tappable only when doing so does not conflict with secondary actions.

### Place Detail

Place detail pages should help users understand why a place is worth discovering.

- Use a prominent photo gallery or hero image.
- Display place name and geographic context near the top.
- Show category and useful metadata without overwhelming the title.
- Present community posts, photos, and recommendations as the primary content.
- Make directions/navigation an obvious action when relevant.
- Separate factual place information from user-submitted opinions.
- Make it clear when information was contributed by the community.
- Do not present the product as a booking or property-listing service.

### Posts & Reviews

Posts and reviews are community contributions associated with a place.

- Use contributor identity and contribution date as supporting metadata.
- Let media lead when the post is photo- or video-based.
- Use readable body text and avoid overly dense content blocks.
- Make reactions, saves, and sharing accessible but visually secondary.
- Provide reporting and moderation affordances without overwhelming ordinary browsing.

### Map Components

**`map-canvas`**

- Mapbox is the initial map rendering provider.
- Support standard, satellite, and terrain/outdoors styles where available and useful.
- Map should remain a first-class exploration surface, not a decorative background.
- Load places by visible viewport and zoom level; do not fetch the entire global place dataset.
- Cluster dense markers and avoid marker overlap.

**`map-marker-default`**

- Neutral, legible marker for an unselected place.
- Use a consistent shape and avoid category rainbow encoding.

**`map-marker-selected`**

- Forest-green selected marker with a clear visual distinction and accessible label/preview.
- Selected state must remain legible across map styles.

**`map-controls`**

- Floating white surface with clear accessible controls for zoom, current location, map style, and other supported map actions.
- Keep controls grouped and separated from the map's own attribution/control requirements.

**`map-place-picker`**

- When creating a place, allow the user to search for a location or tap the map to position a temporary pin.
- Support moving/repositioning the pin before confirmation.
- Show a clear confirm action and resolve the selected location with reverse geocoding where appropriate.
- Do not silently publish a place merely because a user tapped the map.

**`map-bottom-sheet-mobile`**

- On mobile, selected place details and search results can appear in a draggable bottom sheet.
- Preserve enough map visibility to maintain spatial context.
- Use explicit collapsed, half-expanded, and expanded states where needed.

### Inputs & Forms

**`text-input`**

- Minimum height 44px, surface `{colors.surface}`, text `{colors.ink}`, 1px `{colors.border}`, body typography, radius `{rounded.sm}`.
- Focus state uses `{colors.primary}` border and `{colors.focus-ring}`.
- Error state uses semantic danger color and a text explanation, not color alone.

**`form-field`**

- Visible label, optional helper text, input, and validation message.
- Do not rely on placeholder text as the only label.
- Preserve entered values when validation fails.

**`organization-autocomplete`**

- Optional field for associating a place with an organization or brand.
- Search suggestions may show logo, organization name, and domain/country when available.
- User can select a match or keep a custom organization name if no match exists.
- Logo lookup failure must never block place creation.
- Distinguish organization identity from the Place itself and from the organization's relationship to that Place.

### Feedback & States

**`toast`**

- Brief confirmation or recoverable error; do not use for information that requires a decision.

**`empty-state`**

- Explain what is absent and provide one relevant next action.
- Avoid generic empty illustrations that compete with place imagery.

**`loading-state`**

- Use skeletons that reflect the final component geometry; avoid layout shifts.

**`error-state`**

- Explain what failed and provide a retry or recovery path where possible.

**`moderation-state`**

- Clearly distinguish pending, published, hidden, and removed content where visible to the author.
- Do not expose internal moderation details to ordinary viewers.

## Do's and Don'ts

### Do

- Use warm ivory as the default canvas and forest green as the primary action/brand color.
- Let authentic place photography lead discovery and place-detail experiences.
- Keep the map visually calm and make selected markers unmistakable.
- Use shared design tokens across web and mobile while allowing platform-native layouts.
- Keep Place, Post, and Organization visually and conceptually distinct.
- Use concise metadata and make the place name and location easy to scan.
- Design loading, empty, error, disabled, selected, and moderation states deliberately.
- Meet accessible contrast and minimum touch-target requirements.
- Use subtle borders only where they improve grouping, affordance, or comprehension.

### Don't

- Do not reproduce PostHog's hedgehog mascot, wordmark, illustrations, yellow-orange CTA, or exact visual identity.
- Do not use PostHog's cream/yellow palette unchanged; The Hidden Gems uses its own forest/ivory palette.
- Do not turn every component into a bordered white card.
- Do not use heavy shadows, glassmorphism, decorative gradients, or excessive blur.
- Do not make every button, card, and input fully pill-shaped.
- Do not make the interface look like a booking marketplace or property-listing portal.
- Do not use category colors as arbitrary decoration or encode important information with color alone.
- Do not let map controls, labels, and markers compete with one another.
- Do not invent ratings, opening hours, prices, ownership, or verification claims.
- Do not force identical layouts on web and mobile merely to achieve superficial visual parity.

## Responsive Behavior

### Breakpoints

| Name    |       Width | Key Changes                                                                |
| ------- | ----------: | -------------------------------------------------------------------------- |
| wide    |     1440px+ | Wider content area; map/list split view; multi-column discovery grid       |
| desktop | 1024–1439px | Standard web navigation; map/list split adapts to available width          |
| tablet  |  768–1023px | Reduced columns; collapsible filters; map and list may switch between tabs |
| mobile  |   480–767px | Single-column content; compact header; bottom navigation; map bottom sheet |
| narrow  | below 480px | Tightened gutters; stacked controls; avoid horizontal overflow             |

Breakpoints are starting points, not rigid device categories. Use content-driven responsive behavior and test intermediate widths.

### Touch Targets

- Aim for at least 44×44px for primary interactive targets.
- Icon-only actions require accessible labels and sufficiently large hit areas.
- Do not make small visual icons the actual touch target.
- Keep controls clear of device safe areas and gesture navigation.

### Collapsing Strategy

- **Web navigation:** horizontal navigation may collapse into a menu on narrow screens.
- **Mobile navigation:** use bottom navigation for primary app destinations; do not simply shrink desktop navigation.
- **Explore layout:** desktop may show map and results side by side; mobile uses a full-screen map with a draggable results sheet or a dedicated list/map switch.
- **Filters:** desktop may show inline filters or a side panel; mobile uses a filter sheet with clear apply/reset actions.
- **Place detail:** desktop may use media/details columns; mobile uses a vertical image-led layout.
- **Cards:** grid columns reduce progressively; images retain useful aspect ratios and focal points.
- **Forms:** stack fields on mobile and preserve clear labels and validation.
- **Spacing:** reduce section spacing on mobile while retaining enough breathing room.

### Image Behavior

- Use responsive image variants and appropriate resolution for the rendered size.
- Preserve focal points across crops; do not assume center-crop is always correct.
- Lazy-load below-the-fold imagery and reserve dimensions to prevent layout shift.
- Provide meaningful alt text for informative images; decorative images should not create redundant screen-reader output.
- Respect reduced-data and reduced-motion preferences where relevant.

## Accessibility & Interaction

- Target WCAG 2.2 AA for text contrast and essential UI states.
- Never rely on color alone for selected, error, success, or moderation states.
- Provide visible keyboard focus on web.
- Support screen readers with semantic labels for map controls, markers, images, and icon-only actions.
- Respect reduced-motion preferences; motion should clarify state changes, not decorate.
- Use consistent pressed, selected, loading, disabled, error, and success states.
- Map-based actions must have an accessible list/search alternative; users must not be forced to interact with a map to find or select a place.

## Dark Mode

Dark mode is not required for the first MVP release. Build semantic color tokens so a dark theme can be added without rewriting components. Do not simply invert the light palette. Map styles, image overlays, cards, controls, text contrast, and semantic colors need deliberate dark-mode design and testing.

## Implementation Guidance

1. Treat this document as the visual source of truth for web and mobile, but allow platform-specific component implementations.
2. Store shared colors, typography, spacing, radii, and elevation as design tokens in `packages/design-tokens`.
3. Reuse shared schemas, API contracts, and business logic; do not force a single UI component implementation across Next.js and React Native.
4. Keep map rendering provider-specific code isolated. Use Mapbox GL JS on web and `@rnmapbox/maps` on React Native.
5. Define component states explicitly: default, hover (web), pressed, focused, selected, disabled, loading, error, and success as applicable.
6. Test the same key journeys on desktop web, mobile browser, iOS, and Android.
7. Validate contrast, touch targets, responsive layouts, and map legibility using real devices and map styles.
8. Keep visual consistency at the token and interaction level, not by forcing identical screen layouts.

## Known Gaps & Decisions to Validate

- Final logo, wordmark, and brand illustration/graphic language are not defined here.
- The exact map style and marker design need testing with real geographic data at multiple zoom levels.
- The final image ratios and card density should be validated against real community content.
- The category taxonomy and any category-specific visual treatments are not finalized.
- Dark mode is deferred until the light theme and core journeys are stable.
- The exact mobile navigation destinations and web information architecture require product validation.
- Final contrast values should be checked programmatically after tokens are implemented.
- This document defines a proposed design direction; it does not claim that any component or token is already implemented.
