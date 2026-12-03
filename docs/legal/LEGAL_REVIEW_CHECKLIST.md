# Legal review checklist — The Hidden Gems

Items that must be confirmed before treating public legal pages as launch-ready.
Do **not** invent missing values in the product UI.

**Source of truth for published operator/contact values:** `apps/web/config/site-public-info.ts`  
Keep this file. Update fields there; public footer + Contact / Terms / Privacy / Cookies read from it. Remaining `null` fields (street address, retention windows, DSA classification) still show limited “incomplete” notices where relevant.

| Item | Why it matters | Required action | Publication blocker |
| --- | --- | --- | --- |
| Legal operator identity | Terms / Privacy controller name | Confirm registered entity (or sole trader) operating the service | Yes |
| Controller postal address | GDPR Art. 13 transparency | Confirm address for privacy notices | Yes |
| Controller contact email / channel | Rights requests, DSA contact point | Confirm monitored contact; wire Contact form or publish address | Yes |
| Business / VAT ID (if any) | Commercial transparency | Confirm if applicable | If entity exists |
| Data Protection Officer | Only if legally required | Confirm whether DPO must be appointed | If required |
| Hosting / Supabase region | International transfers | Confirm production project region and processors | Yes |
| Mapbox / Cloudinary / OAuth DPA & transfer tools | Processor governance | Confirm contracts / SCCs / adequacy | Yes |
| Exact retention schedules | Privacy transparency | Configure and document deletion windows for logs, backups, reports | Yes |
| Cloudinary asset deletion on account delete | User erasure expectations | Implement or disclose retention of media binaries | Yes |
| EXIF / GPS metadata stripping | Location privacy | Implement if claiming removal; currently not in code | Recommended |
| Parental consent / age verification | Minors (FI DPA §5 → 13 for consent ISS) | Product policy + any verification UX | Recommended |
| DSA classification & SME status | Which Art. 16–22 obligations apply | Confirm hosting/online-platform status and micro/small enterprise status | Yes |
| DSA notice confirmation & statement of reasons completeness | Illegal content notices | Align product notifications with Art. 16–17 | Gap until reviewed |
| Internal complaint-handling (Art. 20) | If online platform + not micro/small | Implement only if classification requires | Conditional |
| Transparency reporting (Art. 15) | If not micro/small | Publish if required | Conditional |
| Cookie / consent UI | ePrivacy | Confirm whether non-essential cookies exist; add CMP only if needed | If optional cookies added |
| Finnish / SV / VI legal translation review | Accurate rights language | Professional review of translated legal pages | Before relying on translations as authoritative |
| Governing law / venue clause | Disputes | Counsel review for consumers outside Finland | Yes |

**English legal text is the drafting language.** Other locales may lag; do not present unreviewed translations as certified.

Last updated: 2026-04-02
