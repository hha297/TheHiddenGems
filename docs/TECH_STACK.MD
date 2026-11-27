# THE HIDDEN GEMS

# Technical Stack & Architecture Strategy

**Document:** Technical Stack
**Version:** 1.1
**Status:** Proposed
**Product:** The Hidden Gems
**Platforms:** Android, iOS, Web
**Architecture:** TypeScript Monorepo + Python Backend Services

---

# 1. Technology Strategy

## 1.1. Core principles

The technology stack should support a global, community-powered location discovery platform across mobile and web.

The architecture should prioritize:

- Cross-platform development.
- Strong geographic and location-based capabilities.
- Scalable media handling.
- Reliable community-generated content.
- Shared business logic across platforms.
- Maintainable modular architecture.
- Efficient AI-assisted development.
- Clear separation of responsibilities.
- Cost efficiency during early development.
- Flexibility to evolve without premature complexity.

## 1.2. Language strategy

Use TypeScript as the primary development language and Python as the secondary language.

| Language   | Responsibility                                                             |
| ---------- | -------------------------------------------------------------------------- |
| TypeScript | Mobile, Web, Admin, shared packages and application logic                  |
| Python     | Custom backend services, data processing and future recommendation systems |
| SQL        | Database queries, migrations and PostgreSQL functions                      |

TypeScript should cover the majority of the application.

Python should be introduced for workloads where its ecosystem provides a meaningful advantage, rather than duplicating existing backend functionality.

---

# 2. Technology Stack Overview

| Layer              | Technology                 | Purpose                              |
| ------------------ | -------------------------- | ------------------------------------ |
| Mobile             | React Native + Expo        | Android and iOS applications         |
| Web                | Next.js                    | Public website and web application   |
| Admin              | Next.js                    | Internal administration dashboard    |
| Primary language   | TypeScript                 | Application development              |
| Secondary language | Python                     | Backend services and data processing |
| Backend platform   | Supabase                   | Core backend infrastructure          |
| Database           | PostgreSQL                 | Relational data storage              |
| Geospatial         | PostGIS                    | Geographic data and spatial queries  |
| Authentication     | Supabase Auth              | User authentication                  |
| Database access    | Supabase Client / SQL      | Application data access              |
| Custom API         | FastAPI                    | Python backend services              |
| Validation         | Zod / Pydantic             | Data validation                      |
| Maps               | Mapbox                     | Map rendering and interaction        |
| Location search    | Mapbox Search Box API      | Place and address autocomplete       |
| Geocoding          | Mapbox Geocoding API       | Coordinate conversion                |
| Company search     | Logo.dev                   | Company and brand autocomplete       |
| Media storage      | Cloudinary                 | Image and video management           |
| Monorepo           | Turborepo + pnpm           | Workspace and build orchestration    |
| Python packages    | uv                         | Python dependency management         |
| Containerization   | Docker                     | Backend development and deployment   |
| Testing            | Vitest, Playwright, Pytest | Application and service testing      |
| Monitoring         | Sentry                     | Error tracking                       |
| Analytics          | PostHog                    | Product analytics                    |
| Web hosting        | Vercel                     | Next.js deployment                   |
| Mobile deployment  | Expo EAS                   | Mobile builds and releases           |
| CI/CD              | GitHub Actions             | Automated checks and deployment      |

---

# 3. Frontend Architecture

## 3.1. Mobile — React Native + Expo

Use React Native with Expo for Android and iOS.

Responsibilities:

- User authentication.
- Interactive map discovery.
- Place creation and editing.
- Community posts.
- Photo and video uploads.
- Reviews and recommendations.
- Saved places and collections.
- User profiles.
- Notifications.
- Location permissions.
- Deep linking.

Recommended technologies:

| Technology       | Purpose                                    |
| ---------------- | ------------------------------------------ |
| React Native     | Cross-platform mobile UI                   |
| Expo             | Native development and application tooling |
| Expo Router      | File-based navigation                      |
| TypeScript       | Type-safe application development          |
| TanStack Query   | Server-state management                    |
| Zustand          | Lightweight client-state management        |
| React Hook Form  | Form handling                              |
| Zod              | Form and data validation                   |
| `@rnmapbox/maps` | Native Mapbox map integration              |
| Expo Image       | Image loading and caching                  |
| Expo Location    | Device location access                     |

### Mobile development requirements

- Use Expo development builds for native modules.
- Use EAS Build for Android and iOS.
- Keep deep linking and authentication flows consistent.
- Avoid putting business logic directly inside screens.
- Reuse shared validation schemas and API contracts.
- Handle offline and poor-network states gracefully.

Note:

`@rnmapbox/maps` requires native configuration and is not intended to run directly inside standard Expo Go.

Use development builds for Mapbox integration.

## 3.2. Web — Next.js

Use Next.js for the public website and web application.

Responsibilities:

- Public Place pages.
- Public Post pages.
- User profiles.
- Global discovery map.
- Search and filtering.
- Collections.
- Authentication.
- SEO.
- Shareable links.

Recommended technologies:

| Technology      | Purpose                 |
| --------------- | ----------------------- |
| Next.js         | Web framework           |
| React           | UI library              |
| TypeScript      | Application language    |
| Tailwind CSS    | Styling                 |
| shadcn/ui       | UI component foundation |
| TanStack Query  | Server-state management |
| Zustand         | Client-state management |
| React Hook Form | Forms                   |
| Zod             | Validation              |
| Mapbox GL JS    | Interactive web maps    |

Public Place pages should be accessible through stable URLs and optimized for search engines.

## 3.3. Admin Dashboard

Use a separate Next.js application.

Responsibilities:

- User management.
- Place management.
- Organization management.
- Post moderation.
- Reports and abuse management.
- Category management.
- Media review.
- Platform analytics.
- Operational tools.

The admin application should use separate permissions and authorization policies.

Do not expose privileged administrative operations to public clients.

---

# 4. Backend Architecture

## 4.1. Supabase — Primary Backend Platform

Supabase is the primary backend platform.

Use it for:

- PostgreSQL database.
- PostGIS extension.
- Authentication.
- Row Level Security.
- Realtime functionality where needed.
- Database migrations.
- Storage where appropriate.
- Edge Functions for lightweight server-side operations.

Supabase should remain the source of truth for core application data.

Do not introduce a separate backend service for functionality that Supabase already handles reliably.

## 4.2. Python — FastAPI

Use Python and FastAPI for custom backend services.

Potential responsibilities:

- Advanced recommendation processing.
- Custom discovery ranking.
- Geographic data processing.
- Complex data aggregation.
- AI-powered features.
- Background processing.
- External API integrations.
- Future machine-learning workloads.

Recommended stack:

| Technology     | Purpose                                                 |
| -------------- | ------------------------------------------------------- |
| Python         | Backend language                                        |
| FastAPI        | API framework                                           |
| Pydantic       | Request and response validation                         |
| SQLAlchemy 2.x | ORM and database access                                 |
| Alembic        | Database migrations when SQLAlchemy owns schema changes |
| HTTPX          | Async HTTP requests                                     |
| Pytest         | Testing                                                 |
| Ruff           | Linting and formatting                                  |
| Pyright        | Static type checking                                    |
| uv             | Python dependency management                            |

### Backend architecture principles

- Supabase remains the source of truth.
- FastAPI should not duplicate Supabase Auth or basic CRUD.
- Use secure server-side database connections.
- Keep API contracts explicit.
- Validate all incoming data.
- Use asynchronous processing for long-running tasks.
- Avoid premature microservices.

FastAPI should be introduced when a specific workload justifies it.

It is not necessary to deploy multiple Python services in the MVP.

---

# 5. Database & Data Architecture

## 5.1. PostgreSQL

Use PostgreSQL as the primary database.

Reasons:

- Strong relational data model.
- Transaction support.
- JSONB support.
- Indexing capabilities.
- Mature ecosystem.
- PostGIS integration.
- Suitable for complex community and location relationships.

## 5.2. PostGIS

PostGIS is essential for the platform's geographic functionality.

Responsibilities:

- Store geographic coordinates.
- Search nearby places.
- Query places inside map viewports.
- Calculate distances.
- Filter places geographically.
- Support spatial indexes.
- Enable future geographic analysis.

Recommended geographic representation:

- Use `geography(Point, 4326)` for global longitude/latitude coordinates and distance queries where appropriate.
- Use spatial indexes such as GiST.
- Keep coordinate validation on the server.

Avoid loading every Place in the database into the client.

Only retrieve data relevant to the visible map viewport or requested search area.

## 5.3. Core data entities

Initial domain entities:

| Entity              | Responsibility                                 |
| ------------------- | ---------------------------------------------- |
| profiles            | User profile information                       |
| places              | Real-world locations                           |
| categories          | Place categories                               |
| place_categories    | Place-category relationships                   |
| organizations       | Companies and brands                           |
| place_organizations | Relationships between Places and Organizations |
| posts               | Community contributions                        |
| media               | Image and video metadata                       |
| saved_places        | User-saved Places                              |
| collections         | Personal and public collections                |
| collection_places   | Places inside collections                      |
| follows             | User relationships                             |
| likes               | Post and content interactions                  |
| comments            | Community discussions                          |
| reports             | Content and user reports                       |
| notifications       | User notifications                             |

### Place and Post separation

A Place represents a real-world location.

A Post represents an individual contribution or experience associated with a Place.

Multiple Posts can belong to the same Place.

Do not create a new Place every time someone publishes a new Post.

### Organization model

Organizations represent companies, brands and other entities associated with Places.

Examples:

- Lumo.
- OP Koti.
- K-Citymarket.
- Lidl.
- IKEA.

An Organization should be reusable across multiple Places.

A Place may have multiple Organization relationships.

Possible relationship types:

- owner
- operator
- property_manager
- brand
- franchise
- seller
- other

Keep Organization and Place data independent.

---

# 6. Maps, Geospatial & Location Discovery

## 6.1. Primary map provider — Mapbox

Mapbox is the primary map provider for the initial implementation.

Use separate SDKs for mobile and web.

| Platform            | Technology                           |
| ------------------- | ------------------------------------ |
| Android / iOS       | Mapbox Maps SDK via `@rnmapbox/maps` |
| Web                 | Mapbox GL JS                         |
| Map styling         | Mapbox Studio                        |
| Geospatial database | PostgreSQL + PostGIS                 |

Official documentation:

- https://www.mapbox.com/
- https://docs.mapbox.com/mapbox-gl-js/
- https://github.com/rnmapbox/maps

Use Mapbox as the default implementation, but avoid coupling the entire application domain to provider-specific APIs.

## 6.2. Map styles

Support multiple map visualization modes.

| Style                 | Purpose                                           |
| --------------------- | ------------------------------------------------- |
| Standard              | Default map with roads, labels and places         |
| Satellite             | Satellite imagery                                 |
| Satellite with Labels | Satellite imagery with geographic labels          |
| Outdoors / Terrain    | Natural features, outdoor exploration and terrain |
| 3D                    | 3D buildings and terrain where supported          |

Prefer Mapbox Standard and Standard Satellite for new implementations.

Use Mapbox Studio for custom styling.

Terrain visualization may require elevation data sources and additional configuration.

Do not assume that every style supports identical 3D capabilities.

## 6.3. Map interactions

The map should provide an interactive experience inspired by Airbnb's map interface.

Required interactions:

- Pan and zoom.
- Select an existing Place marker.
- Display a selected Place preview.
- Place a new pin by tapping or clicking the map.
- Drag and reposition a pin.
- Confirm the selected location.
- Display contextual actions.
- Open a Place detail bottom sheet or side panel.
- Switch map styles.
- Show the user's current location when permission is granted.
- Cluster nearby markers at lower zoom levels.
- Expand clusters when zooming in.

### New Place creation flow

1. User opens the map.
2. User selects the add-place action.
3. User searches for an address or moves the map.
4. User taps the desired location.
5. The application places a temporary pin.
6. User can reposition the pin.
7. User confirms the location.
8. The application reverse-geocodes the coordinates where possible.
9. User enters Place information.
10. The Place is saved.

The user must be able to create a Place even if reverse geocoding does not return a result.

### Selected Place interaction

When a user selects an existing marker:

- Highlight the selected marker.
- Show a compact Place preview.
- Display its name and relevant information.
- Show available photos.
- Allow the user to open the full Place page.
- Provide save and share actions.
- Provide directions where supported.

Map interaction UI should be implemented as application components.

Do not expect the map SDK to provide the complete Airbnb-style experience automatically.

## 6.4. Location search and geocoding

Use Mapbox Search Box API and Geocoding API.

| Service        | Purpose                                       |
| -------------- | --------------------------------------------- |
| Search Box API | Interactive search suggestions and POI search |
| Geocoding API  | Forward and reverse geocoding                 |
| PostGIS        | Application-owned geographic queries          |

Required capabilities:

- Search for places and addresses.
- Autocomplete while typing.
- Retrieve coordinates for selected search results.
- Reverse geocode selected map coordinates.
- Search within a geographic viewport.
- Search nearby locations.
- Filter by category and distance.

Do not confuse external map-provider search results with Places created and managed by The Hidden Gems.

External search results may be used to help users locate a position, but the platform's own Place records remain separate.

Review provider terms and storage restrictions before persisting third-party geocoding results.

## 6.5. Map data loading and performance

- Load Places based on the visible map viewport.
- Use PostGIS spatial queries.
- Use pagination or bounded result sets.
- Cluster markers when appropriate.
- Avoid fetching every Place at low zoom levels.
- Cache appropriate responses.
- Debounce viewport queries.
- Cancel outdated requests when the map moves.
- Avoid unnecessary rerenders during camera movement.
- Keep marker interaction responsive.

Use Mapbox source clustering or server-side clustering depending on the dataset and required behavior.

## 6.6. Map provider abstraction

Create a shared map interface where practical.

For example:

- Map camera operations.
- Map style selection.
- Marker data.
- Selected location.
- Viewport bounds.
- Place selection events.
- Coordinate selection events.

Keep provider-specific implementation inside platform-specific map components.

MapLibre is a potential future alternative if cost, provider restrictions or vendor lock-in become concerns.

Do not implement two map providers in the MVP.

## 6.7. Optional future map capabilities

Potential future additions:

- Mapbox Directions API.
- Route visualization.
- Offline maps.
- Advanced 3D visualization.
- Custom geographic overlays.
- Advanced elevation analysis.
- Geographic heatmaps.

These are not required for the initial MVP.

---

# 7. Company & Brand Integration

## 7.1. Logo.dev

Use Logo.dev for company and brand autocomplete.

Examples:

- Housing: Lumo, OP Koti.
- Supermarkets: Lidl, K-Citymarket, Prisma.
- Retail: IKEA, Gigantti.
- Other companies and service providers.

Official website:

https://www.logo.dev/

Potential capabilities:

- Company search.
- Domain identification.
- Logo retrieval.
- Brand logo display.

## 7.2. Organization autocomplete flow

When creating or editing a Place:

1. User enters a company or brand name.
2. The application searches for matching Organizations.
3. Matching suggestions appear with logos when available.
4. User selects an existing Organization.
5. If no suitable result exists, the user can create a custom Organization.
6. The Organization is saved for future reuse.

Company association must be optional.

Users must be able to create Places without selecting an Organization.

## 7.3. Organization data storage

Store canonical Organization records in PostgreSQL.

Suggested fields:

- id
- name
- normalized_name
- domain
- logo_url or logo_domain
- country
- source
- created_by
- created_at
- updated_at

Do not depend on Logo.dev for every subsequent render.

Store reusable Organization metadata and cache search results appropriately.

Use the Logo.dev secret key only on the server.

Use a monogram or initials fallback when no logo is available.

## 7.4. Organization data integrity

- Prevent accidental duplicate Organizations.
- Normalize names for matching.
- Do not automatically merge records based only on similar names.
- Allow corrections and reporting.
- Distinguish brand, owner, operator and property manager.
- Do not assume that a company owns every location associated with its brand.

Custom Organizations must continue working if the external API is unavailable.

---

# 8. Media Architecture

## 8.1. Cloudinary

Use Cloudinary as the primary image and video management platform.

Responsibilities:

- Image uploads.
- Video uploads.
- Image optimization.
- Responsive image delivery.
- Image transformations.
- Thumbnail generation.
- Video transcoding where supported.
- CDN delivery.

Official website:

https://cloudinary.com/

## 8.2. Media principles

- Avoid serving original high-resolution images everywhere.
- Generate optimized image variants.
- Use thumbnails in map previews.
- Load full-resolution images on demand.
- Lazy-load media.
- Limit upload sizes and formats.
- Validate uploads.
- Strip sensitive EXIF GPS information where appropriate.
- Store media ownership and metadata in PostgreSQL.

Keep media storage independent from Place and Post records.

A Post can contain multiple Media records.

---

# 9. Shared Packages & Code Reuse

Use shared packages for reusable domain logic and contracts.

Recommended packages:

| Package         | Responsibility                                |
| --------------- | --------------------------------------------- |
| `shared`        | Shared utilities and domain types             |
| `schemas`       | Zod validation schemas                        |
| `api-contracts` | API request and response contracts            |
| `config`        | Shared tooling configuration                  |
| `design-tokens` | Colors, spacing, typography and design tokens |

Avoid sharing UI components indiscriminately between web and native.

Share business logic, validation and data contracts where practical.

Keep platform-specific UI implementations separate when their behavior or rendering requirements differ.

---

# 10. Development Tooling

## 10.1. Monorepo

Use Turborepo and pnpm.

Benefits:

- Shared dependencies.
- Consistent tooling.
- Clear package ownership.
- Faster build pipelines.
- Easier parallel development.
- Shared validation and API contracts.

## 10.2. Python tooling

Use uv for Python dependency management.

Keep Python dependencies isolated from the JavaScript workspace.

Use Docker for reproducible backend environments.

## 10.3. Code quality

| Tool                   | Purpose                       |
| ---------------------- | ----------------------------- |
| ESLint                 | TypeScript linting            |
| Prettier               | Formatting                    |
| TypeScript strict mode | Type safety                   |
| Ruff                   | Python linting and formatting |
| Pyright                | Python static type checking   |
| Husky / lint-staged    | Optional pre-commit checks    |

Use consistent formatting and strict validation across all applications.

---

# 11. Testing Strategy

## 11.1. Frontend testing

| Tool                         | Purpose                      |
| ---------------------------- | ---------------------------- |
| Vitest                       | Unit and integration testing |
| React Native Testing Library | Mobile component testing     |
| Playwright                   | Web end-to-end testing       |

## 11.2. Backend testing

| Tool                     | Purpose                             |
| ------------------------ | ----------------------------------- |
| Pytest                   | Python unit and integration testing |
| HTTPX                    | FastAPI endpoint testing            |
| PostgreSQL test database | Database integration testing        |

## 11.3. Critical test areas

- Authentication and authorization.
- Place creation and editing.
- Duplicate Place handling.
- Organization autocomplete.
- Custom Organization creation.
- Geographic queries.
- Map viewport loading.
- Pin placement and repositioning.
- Media uploads.
- Post creation.
- Reporting and moderation.
- Account deletion.
- Public Place URLs.

Map behavior must be tested on real devices, not only mocked components.

---

# 12. Infrastructure & Deployment

## 12.1. Hosting

| Component | Deployment                |
| --------- | ------------------------- |
| Web       | Vercel                    |
| Mobile    | Expo EAS                  |
| Supabase  | Supabase managed platform |
| FastAPI   | Docker-compatible hosting |
| Media     | Cloudinary                |
| CI/CD     | GitHub Actions            |

## 12.2. Environments

Maintain separate environments:

- Development.
- Staging.
- Production.

Use separate environment variables and credentials.

Never commit API secrets or service-role keys to the repository.

## 12.3. CI/CD

GitHub Actions should run:

- Linting.
- Type checking.
- Unit tests.
- Integration tests where appropriate.
- Build verification.
- Migration validation.
- Deployment workflows.

Deploy only after required checks pass.

---

# 13. Monitoring & Analytics

## 13.1. Sentry

Use Sentry for:

- Frontend error tracking.
- Mobile crash reporting.
- Backend exception monitoring.
- Performance monitoring.
- Release tracking.

## 13.2. PostHog

Use PostHog for product analytics.

Track important events:

- User registration.
- Place creation.
- Post creation.
- Map exploration.
- Place selection.
- Place saves.
- Search usage.
- Organization selection.
- Collection creation.
- Place sharing.

Use analytics to understand discovery and retention rather than measuring raw map interactions alone.

Respect applicable privacy and consent requirements.

---

# 14. AI-Assisted Development

The repository should support parallel development using AI coding agents.

Potential tools:

- Cursor.
- Claude Code.
- GitHub Copilot.
- OpenAI Codex.

## 14.1. Parallel development principles

Agents should work on clearly separated areas.

Examples:

- Mobile application.
- Web application.
- Backend services.
- Database schema.
- Map implementation.
- Admin dashboard.
- Testing and documentation.

## 14.2. Development rules

- Maintain clear package ownership.
- Define API contracts before parallel implementation.
- Avoid multiple agents modifying the same critical files.
- Use feature branches or Git worktrees.
- Require tests before merging.
- Review database migrations carefully.
- Keep architecture documentation updated.

## 14.3. Repository instructions

Maintain:

- `AGENTS.md`
- `.cursor/rules/`
- `.claude/agents/`

These files should explain project architecture, coding conventions, boundaries and development workflows.

---

# 15. Repository Structure

Recommended monorepo structure:

```text
the-hidden-gems/
│
├── apps/
│   ├── mobile/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── stores/
│   │   └── package.json
│   │
│   ├── web/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── hooks/
│   │   ├── services/
│   │   └── package.json
│   │
│   └── admin/
│       ├── app/
│       ├── components/
│       ├── features/
│       ├── services/
│       └── package.json
│
├── services/
│   └── api/
│       ├── app/
│       │   ├── api/
│       │   ├── core/
│       │   ├── models/
│       │   ├── schemas/
│       │   ├── services/
│       │   └── main.py
│       ├── tests/
│       ├── pyproject.toml
│       └── Dockerfile
│
├── packages/
│   ├── shared/
│   ├── schemas/
│   ├── api-contracts/
│   ├── config/
│   └── design-tokens/
│
├── supabase/
│   ├── migrations/
│   ├── functions/
│   └── seed/
│
├── docs/
│   ├── product/
│   │   ├── BUSINESS_PLAN.md
│   │   ├── PRODUCT_REQUIREMENTS.md
│   │   ├── ROADMAP.md
│   │   └── UX_SPECIFICATION.md
│   │
│   ├── engineering/
│   │   ├── TECH_STACK.md
│   │   ├── ARCHITECTURE.md
│   │   ├── DATABASE_SCHEMA.md
│   │   ├── API_SPECIFICATION.md
│   │   └── SECURITY.md
│   │
│   └── decisions/
│       └── ARCHITECTURE_DECISION_RECORDS.md
│
├── infrastructure/
│   ├── docker/
│   └── deployment/
│
├── .github/
│   └── workflows/
│
├── .cursor/
│   └── rules/
│
├── .claude/
│   └── agents/
│
├── AGENTS.md
├── README.md
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
├── pyproject.toml
└── uv.lock
```
