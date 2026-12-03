-- Simplified moderation messaging:
-- - Store message_to_reporter on reports (required when resolving/dismissing)
-- - Block new reports against hidden/deleted content
-- Notification payload carries message_to_owner for hide/restore (no history UI)

alter table public.reports
  add column if not exists message_to_reporter text;

comment on column public.reports.message_to_reporter is
  'Admin message shown to the reporter when the report is resolved or dismissed.';

-- Allow simplified notification types (keep older types for existing rows).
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
      'report_resolved',
      'report_dismissed',
      'content_hidden',
      'content_removed',
      'content_restored'
    )
  );

-- Prevent new reports on hidden (flagged) or soft-deleted (rejected) content.
create or replace function public.enforce_report_target_reportable()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  mod_status text;
begin
  if new.target_type = 'place' then
    select moderation_status::text into mod_status from public.places where id = new.target_id;
  elsif new.target_type = 'post' then
    select moderation_status::text into mod_status from public.posts where id = new.target_id;
  elsif new.target_type = 'comment' then
    select moderation_status::text into mod_status from public.comments where id = new.target_id;
  else
    return new;
  end if;

  if mod_status is null then
    raise exception 'report_target_not_found';
  end if;

  if mod_status in ('flagged', 'rejected') then
    raise exception 'report_target_not_reportable';
  end if;

  return new;
end;
$$;

drop trigger if exists reports_enforce_target_reportable on public.reports;
create trigger reports_enforce_target_reportable
  before insert on public.reports
  for each row
  execute function public.enforce_report_target_reportable();
