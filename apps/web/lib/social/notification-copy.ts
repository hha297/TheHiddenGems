import type { NotificationItem } from '@/lib/social/types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Translate = (key: string, options?: any) => string;

/** User-facing notification copy. Never includes reporter identity or internal notes. */
export function notificationCopy(
  item: NotificationItem,
  t: Translate,
  actorName: string,
): { title: string; body: string } {
  const adminMessage = item.payload?.message?.trim();

  switch (item.type) {
    case 'new_follower':
      return {
        title: t('notificationNewFollowerTitle', { defaultValue: actorName }),
        body: t('notificationNewFollower', { name: actorName }),
      };
    case 'followed_place':
      return {
        title: t('notificationFollowedPlaceTitle', { defaultValue: actorName }),
        body: t('notificationFollowedPlace', { name: actorName }),
      };
    case 'followed_contribution':
      return {
        title: t('notificationFollowedContributionTitle', {
          defaultValue: actorName,
        }),
        body: t('notificationFollowedContribution', { name: actorName }),
      };
    case 'contribution_liked':
      return {
        title: t('notificationContributionLikedTitle', { defaultValue: actorName }),
        body: t('notificationContributionLiked', { name: actorName }),
      };
    case 'contribution_commented':
      return {
        title: t('notificationContributionCommentedTitle', { defaultValue: actorName }),
        body: t('notificationContributionCommented', { name: actorName }),
      };
    case 'place_contribution':
      return {
        title: t('notificationPlaceContributionTitle', { defaultValue: actorName }),
        body: t('notificationPlaceContribution', { name: actorName }),
      };
    case 'place_suggestion_received':
      return {
        title: t('notificationPlaceSuggestionReceivedTitle'),
        body: t('notificationPlaceSuggestionReceived'),
      };
    case 'place_suggestion_admin_review':
      return {
        title: t('notificationPlaceSuggestionAdminReviewTitle', {
          defaultValue: 'New place correction to review',
        }),
        body: t('notificationPlaceSuggestionAdminReview', {
          defaultValue: 'A community correction is waiting in moderation.',
        }),
      };
    case 'place_suggestion_approved':
      return {
        title: t('notificationPlaceSuggestionApprovedTitle'),
        body: t('notificationPlaceSuggestionApproved'),
      };
    case 'place_suggestion_rejected':
      return {
        title: t('notificationPlaceSuggestionRejectedTitle'),
        body: t('notificationPlaceSuggestionRejected'),
      };
    case 'place_suggestion_applied':
      return {
        title: t('notificationPlaceSuggestionAppliedTitle'),
        body: t('notificationPlaceSuggestionApplied'),
      };
    case 'place_suggestion_declined':
      return {
        title: t('notificationPlaceSuggestionDeclinedTitle'),
        body: t('notificationPlaceSuggestionDeclined'),
      };
    case 'place_suggestion_conflict':
      return {
        title: t('notificationPlaceSuggestionConflictTitle'),
        body: t('notificationPlaceSuggestionConflict'),
      };
    case 'place_verified':
      return {
        title: t('notificationPlaceVerifiedTitle'),
        body: t('notificationPlaceVerified'),
      };
    case 'place_verification_revoked':
      return {
        title: t('notificationPlaceVerificationRevokedTitle'),
        body: t('notificationPlaceVerificationRevoked'),
      };
    case 'place_needs_review':
      return {
        title: t('notificationPlaceNeedsReviewTitle'),
        body: t('notificationPlaceNeedsReview'),
      };
    case 'content_report_reviewed':
      return {
        title: t('notificationContentReportReviewedTitle'),
        body: t('notificationContentReportReviewed'),
      };
    case 'report_resolved':
    case 'report_reviewed_action':
    case 'report_reviewed_no_action':
      return {
        title: t('notificationReportReviewedTitle'),
        body: adminMessage || t('notificationReportReviewedActionBody'),
      };
    case 'report_dismissed':
    case 'report_closed':
      return {
        title: t('notificationReportClosedTitle'),
        body: adminMessage || t('notificationReportClosedBody'),
      };
    case 'content_hidden':
      return {
        title: t('notificationContentHiddenTitle'),
        body:
          adminMessage ||
          t('notificationContentHiddenBody', {
            reason: t('moderationPublicReason_other'),
          }),
      };
    case 'content_removed':
      return {
        title: t('notificationContentRemovedTitle'),
        body:
          adminMessage ||
          t('notificationContentRemovedBody', {
            reason: t('moderationPublicReason_other'),
          }),
      };
    case 'content_restored':
      return {
        title: t('notificationContentRestoredTitle'),
        body: adminMessage || t('notificationContentRestoredBody'),
      };
    default:
      return {
        title: t('notifications'),
        body: t('notifications'),
      };
  }
}
