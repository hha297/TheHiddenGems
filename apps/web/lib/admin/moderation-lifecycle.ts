/**
 * Report status and content status are independent.
 *
 * Content DB → product label:
 *   approved → published
 *   flagged  → hidden
 *   rejected → deleted (soft)
 *   pending  → pending
 */

export const CONTENT_ACTIONS = ['hide', 'restore'] as const;
export type ContentAction = (typeof CONTENT_ACTIONS)[number];

export const REPORT_ACTIONS = ['reviewing', 'resolved', 'dismissed'] as const;
export type ReportAction = (typeof REPORT_ACTIONS)[number];

export type ContentVisibilityLabel =
  | 'published'
  | 'hidden'
  | 'deleted'
  | 'pending'
  | 'unknown';

export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';

const MIN_MESSAGE_LENGTH = 8;
const MAX_MESSAGE_LENGTH = 1000;

export function toContentVisibilityLabel(
  moderationStatus: string | null | undefined,
): ContentVisibilityLabel {
  switch (moderationStatus) {
    case 'approved':
      return 'published';
    case 'flagged':
      return 'hidden';
    case 'rejected':
      return 'deleted';
    case 'pending':
      return 'pending';
    default:
      return 'unknown';
  }
}

export function canHideContent(moderationStatus: string | null | undefined): boolean {
  return moderationStatus === 'approved' || moderationStatus === 'pending';
}

export function canRestoreContent(moderationStatus: string | null | undefined): boolean {
  return moderationStatus === 'flagged';
}

export function isContentReportable(moderationStatus: string | null | undefined): boolean {
  return moderationStatus === 'approved' || moderationStatus === 'pending';
}

export function nextContentStatus(input: {
  action: ContentAction;
  currentStatus: string;
  previousPublishedStatus?: string | null;
}): { ok: true; nextStatus: string } | { ok: false; error: string } {
  const { action, currentStatus } = input;

  if (action === 'hide') {
    if (!canHideContent(currentStatus)) {
      return { ok: false, error: 'content_not_hideable' };
    }
    return { ok: true, nextStatus: 'flagged' };
  }

  if (action === 'restore') {
    if (!canRestoreContent(currentStatus)) {
      return { ok: false, error: 'content_not_restorable' };
    }
    const prev = input.previousPublishedStatus;
    const restored =
      prev === 'approved' || prev === 'pending'
        ? prev
        : prev && prev !== 'flagged' && prev !== 'rejected'
          ? prev
          : 'approved';
    return { ok: true, nextStatus: restored };
  }

  return { ok: false, error: 'invalid_action' };
}

export function normalizeRequiredMessage(
  value: string | null | undefined,
): { ok: true; message: string } | { ok: false; error: 'message_required' } {
  const message = value?.trim() ?? '';
  if (message.length < MIN_MESSAGE_LENGTH || message.length > MAX_MESSAGE_LENGTH) {
    return { ok: false, error: 'message_required' };
  }
  return { ok: true, message };
}

export function requiresReporterMessage(action: ReportAction): boolean {
  return action === 'resolved' || action === 'dismissed';
}

export function requiresOwnerMessage(action: ContentAction): boolean {
  return action === 'hide' || action === 'restore';
}

export function reporterNotificationType(
  action: Exclude<ReportAction, 'reviewing'>,
): 'report_resolved' | 'report_dismissed' {
  return action === 'resolved' ? 'report_resolved' : 'report_dismissed';
}

export function ownerNotificationType(
  action: ContentAction,
): 'content_hidden' | 'content_restored' {
  return action === 'hide' ? 'content_hidden' : 'content_restored';
}

export function auditActionForContent(action: ContentAction): string {
  return action === 'hide' ? 'content_hide' : 'content_restore';
}

export function auditActionForReport(status: ReportStatus): string {
  return `report_${status}`;
}

/** Payload visible to end users — never include reporter identity. */
export function userFacingMessagePayload(message: string): Record<string, string> {
  return { message };
}

export function assertNoPrivateLeak(payload: Record<string, unknown>): void {
  const forbidden = [
    'internalNote',
    'internal_note',
    'reporterId',
    'reporter_id',
    'reporterUsername',
    'actorEmail',
  ];
  for (const key of forbidden) {
    if (key in payload) {
      throw new Error(`private_field_leak:${key}`);
    }
  }
}
