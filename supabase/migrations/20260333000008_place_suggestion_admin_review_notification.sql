-- Allow admin review notifications for new place correction suggestions.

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
      'content_report_reviewed',
      'place_suggestion_received',
      'place_suggestion_approved',
      'place_suggestion_rejected',
      'place_suggestion_applied',
      'place_suggestion_declined',
      'place_suggestion_conflict',
      'place_suggestion_admin_review',
      'place_verified',
      'place_verification_revoked',
      'place_needs_review'
    )
  );
