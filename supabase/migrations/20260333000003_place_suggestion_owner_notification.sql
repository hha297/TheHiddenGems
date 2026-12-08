-- Notify place owners when someone submits an edit suggestion.

alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check
  check (
    type in (
      'new_follower',
      'followed_place',
      'followed_contribution',
      'contribution_liked',
      'contribution_commented',
      'place_contribution',
      'report_reviewed_action',
      'report_reviewed_no_action',
      'report_closed',
      'report_resolved',
      'report_dismissed',
      'content_hidden',
      'content_removed',
      'content_restored',
      'place_suggestion_received',
      'place_suggestion_approved',
      'place_suggestion_rejected'
    )
  );
