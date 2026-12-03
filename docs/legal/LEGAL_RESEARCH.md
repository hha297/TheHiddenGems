# Legal research notes — The Hidden Gems

**Drafting date:** 2 April 2026  
**Primary jurisdiction framing:** Finland / European Union  
**Status:** Internal research for product documentation — **not** a substitute for counsel review.

## Sources consulted

| Instrument | Official reference |
| --- | --- |
| GDPR (EU) 2016/679 | https://eur-lex.europa.eu/eli/reg/2016/679 |
| DSA (EU) 2022/2065 | https://eur-lex.europa.eu/eli/reg/2022/2065 |
| ePrivacy Directive 2002/58/EC | https://eur-lex.europa.eu/eli/dir/2002/58 |
| Finnish Data Protection Act 1050/2018 (incl. age for ISS consent) | Finlex / tietosuoja.fi |
| Traficom DSA guidance (FI) | https://www.traficom.fi/en/data-economy-and-data-intermediation/obligations-online-platforms |
| Data Protection Ombudsman (FI) | https://tietosuoja.fi/en |
| Finnish Copyright Act (translation) | https://www.finlex.fi/en/legislation/translations/1961/eng/404 |
| Unfair commercial practices (EU overview) | https://europa.eu/youreurope/citizens/consumers/unfair-treatment/unfair-commercial-practices/index_en.htm |

## GDPR — practical implications for this product

| Theme | Implication for The Hidden Gems |
| --- | --- |
| Art. 5 principles | Collect only needed data; keep accurate Place/profile data feasible; secure Auth/DB; retention must be defined (currently incomplete for logs/media binaries). |
| Art. 6 bases | Prefer **contract** for core account/map contribution features; **legitimate interests** for security, moderation, abuse prevention (with balancing); **consent** for browser geolocation and any future optional analytics; **legal obligation** where law requires retention/reporting. Do not label everything as consent. |
| Art. 12–13 | Privacy notice must name controller, purposes, recipients, transfers, retention, rights — **blocked** until operator identity is confirmed. |
| Art. 15–21 | Access via export API (partial); rectification via settings; erasure via delete account (DB-focused); portability partially via export JSON; object to LI processing via contact once configured. |
| Art. 28 processors | Supabase, Cloudinary, host, Mapbox (as applicable) need appropriate contracts. |
| Art. 32 | RLS, signed uploads, service-role isolation, HTTPS — describe only verified controls. |
| Art. 44+ transfers | Disclose only after production regions known. |
| Art. 77 | Users may complain to Finnish DPA (tietosuoja.fi) and, depending on residence, their local SA. |

**Finnish DPA §5:** For information-society services offered directly to a child where processing is based on consent, processing is lawful from **age 13** in Finland. Platform policy should align; **no age gate is implemented in code**.

## DSA — applicability assessment (draft)

| Question | Draft assessment |
| --- | --- |
| Is THG an intermediary / hosting service? | **Likely yes** — stores and disseminates user-generated Places, Posts, media, comments. |
| Online platform? | **Likely yes** if it stores and disseminates information to the public at the request of users (public Places/Posts). Final classification needs counsel. |
| Micro/small enterprise exemption | If &lt;50 employees and ≤ €10M turnover/balance sheet, **additional online-platform obligations** (e.g. Art. 20 internal complaint system, trusted flaggers, certain transparency reports) **may not apply**. Confirm facts. |
| Obligations that often still matter for hosting / intermediary | Clear terms (Art. 14); notice mechanisms for illegal content (Art. 16); statements of reasons for restrictions (Art. 17); points of contact (Art. 11–12); annual transparency reporting may be exempt for micro/small (Art. 15 exemption). |
| Product gaps vs ideal DSA notice flow | Reports exist; admin Resolve/Dismiss/Hide/Restore with mandatory messages exist. Receipt confirmations, full redress information, and machine-readable ToS packaging need review. |

**Do not claim** Traficom-facing processes or Art. 20 appeals exist beyond what the product implements.

## Copyright (Finnish Copyright Act — high level)

- Users generally retain copyright in original photos, text, and videos they create.
- Platform needs a **limited licence** to host, display, technically adapt (resize/transcode), and distribute content as needed to run the service — **not** a transfer of ownership.
- Unauthorized uploads remain the uploader’s responsibility; rights-holders can report via Contact / report tools.
- Account deletion removes DB-linked media rows; CDN copies and caches may lag; backups/legal copies may persist briefly.

## Consumer / commercial transparency

- Current product is **not** a booking or payment marketplace.
- Sponsored placement / affiliate features are **roadmap**, not verified live features — policies should require disclosure **if/when** introduced, without claiming they exist today.
- Fake or incentivized “independent” recommendations must be prohibited in Guidelines.

## Cookies / ePrivacy

Verified client storage is mostly **essential/functional** (auth session, theme, locale, location opt-in, UX flags). **No marketing analytics SDK** in web code. Do **not** invent ad cookies. A consent banner is **not** required merely for decoration; add CMP only if non-essential tracking is introduced.

## Distinctions used in public docs

1. **Legal requirement** — GDPR/DSA/etc.  
2. **Platform policy** — Community Guidelines voluntary rules (e.g. residential privacy).  
3. **Product behavior** — what the code does today.

Last updated: 2026-04-02
