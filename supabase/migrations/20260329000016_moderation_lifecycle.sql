-- Complete report / content moderation lifecycle:
-- - Audit fields for public reason vs internal note
-- - Notification types for reporter + content owner
-- - Deduped notifications keyed by audit event

-- ---------------------------------------------------------------------------
-- Audit log: public vs internal + content transition metadata
-- ---------------------------------------------------------------------------

alter table public.moderation_audit_log
  add column if not exists public_reason text,
  add column if not exists internal_note text,
  add column if not exists report_id uuid references public.reports (id) on delete set null,
  add column if not exists previous_content_status text,
  add column if not exists new_content_status text;

create index if not exists moderation_audit_log_report_idx
  on public.moderation_audit_log (report_id)
  where report_id is not null;

comment on column public.moderation_audit_log.public_reason is
  'Reason shown to the content owner in notifications. Never includes reporter identity.';
comment on column public.moderation_audit_log.internal_note is
  'Admin-only investigation note. Never exposed to non-admin clients.';

-- ---------------------------------------------------------------------------
-- Notifications: moderation event types + payload + dedupe
-- ---------------------------------------------------------------------------

alter table public.notifications
  add column if not exists payload jsonb not null default '{}'::jsonb,
  add column if not exists source_event_id uuid;

alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check
  check (
    type in (
      'new_follower',
      'followed_place',
      'followed_contribution',
      'report_reviewed_action',
      'report_reviewed_no_action',
      'report_closed',
      'content_hidden',
      'content_removed',
      'content_restored'
    )
  );

alter table public.notifications
  drop constraint if exists notifications_entity_type_check;

alter table public.notifications
  add constraint notifications_entity_type_check
  check (
    entity_type is null
    or entity_type in ('user', 'place', 'post', 'comment', 'report')
  );

create unique index if not exists notifications_source_event_dedupe
  on public.notifications (recipient_id, type, source_event_id)
  where source_event_id is not null;

comment on column public.notifications.payload is
  'Public-safe metadata only (e.g. publicReason). Never store internal notes or reporter identity.';
comment on column public.notifications.source_event_id is
  'Usually moderation_audit_log.id — prevents duplicate notifications for the same action.';

-- ---------------------------------------------------------------------------
-- Content status mapping (application convention, documented here):
--   approved  → Published (publicly visible when place/post published)
--   flagged   → Hidden
--   rejected  → Deleted (soft)
--   pending   → Pending pre-publish moderation
-- Report status remains independent: open | reviewing | resolved | dismissed
-- ---------------------------------------------------------------------------
