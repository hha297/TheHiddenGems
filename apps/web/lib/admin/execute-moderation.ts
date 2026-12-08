import type { SupabaseClient } from '@supabase/supabase-js';
import {
  assertNoPrivateLeak,
  auditActionForContent,
  auditActionForReport,
  nextContentStatus,
  normalizeRequiredMessage,
  ownerNotificationType,
  reporterNotificationType,
  requiresOwnerMessage,
  requiresReporterMessage,
  userFacingMessagePayload,
  type ContentAction,
  type ReportAction,
  type ReportStatus,
} from '@/lib/admin/moderation-lifecycle';
import { notifyUser } from '@/lib/admin/notify';

const TARGET_TABLE: Record<string, 'places' | 'posts' | 'comments'> = {
  place: 'places',
  post: 'posts',
  comment: 'comments',
};

const OWNER_COLUMN: Record<'places' | 'posts' | 'comments', string> = {
  places: 'created_by',
  posts: 'author_id',
  comments: 'author_id',
};

export type ModerateContentInput = {
  actorId: string;
  targetType: 'place' | 'post' | 'comment';
  targetId: string;
  action: ContentAction;
  messageToOwner: string;
  reportId?: string | null;
};

export type FinalizeReportInput = {
  actorId: string;
  reportId: string;
  action: ReportAction;
  messageToReporter?: string | null;
};

type AuditRow = { id: string };

async function insertNotification(
  admin: SupabaseClient,
  input: {
    recipientId: string;
    type: string;
    entityType: string | null;
    entityId: string | null;
    payload?: Record<string, string>;
    sourceEventId: string;
  },
) {
  const payload = input.payload ?? {};
  assertNoPrivateLeak(payload);

  const { error } = await admin.from('notifications').insert({
    recipient_id: input.recipientId,
    actor_id: null,
    type: input.type,
    entity_type: input.entityType,
    entity_id: input.entityId,
    payload,
    source_event_id: input.sourceEventId,
    is_read: false,
  });

  if (error && error.code !== '23505') {
    throw new Error(error.message || 'notification_failed');
  }
}

async function resolveContentOwner(
  admin: SupabaseClient,
  table: 'places' | 'posts' | 'comments',
  targetId: string,
): Promise<{ ownerId: string; moderationStatus: string } | null> {
  const ownerCol = OWNER_COLUMN[table];
  const { data, error } = await admin
    .from(table)
    .select('*')
    .eq('id', targetId)
    .maybeSingle();

  if (error || !data) return null;
  const row = data as unknown as Record<string, unknown>;
  const ownerId = row[ownerCol];
  const moderationStatus = row.moderation_status;
  if (typeof ownerId !== 'string' || typeof moderationStatus !== 'string') return null;
  return { ownerId, moderationStatus };
}

async function previousStatusBeforeHide(
  admin: SupabaseClient,
  targetType: string,
  targetId: string,
): Promise<string | null> {
  const { data } = await admin
    .from('moderation_audit_log')
    .select('previous_content_status, action')
    .eq('target_type', targetType)
    .eq('target_id', targetId)
    .eq('action', 'content_hide')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const prev = (data as { previous_content_status?: string | null } | null)
    ?.previous_content_status;
  return typeof prev === 'string' ? prev : null;
}

export async function moderateContent(
  admin: SupabaseClient,
  input: ModerateContentInput,
): Promise<{
  moderationStatus: string;
  auditId: string;
  previousStatus: string;
}> {
  const table = TARGET_TABLE[input.targetType];
  if (!table) throw new Error('unsupported_target');

  if (!requiresOwnerMessage(input.action)) {
    throw new Error('invalid_action');
  }

  const message = normalizeRequiredMessage(input.messageToOwner);
  if (!message.ok) throw new Error(message.error);

  const current = await resolveContentOwner(admin, table, input.targetId);
  if (!current) throw new Error('target_not_found');

  const previousForRestore =
    input.action === 'restore'
      ? await previousStatusBeforeHide(admin, input.targetType, input.targetId)
      : null;

  const transition = nextContentStatus({
    action: input.action,
    currentStatus: current.moderationStatus,
    previousPublishedStatus: previousForRestore,
  });
  if (!transition.ok) throw new Error(transition.error);

  const { data: updated, error: updateError } = await admin
    .from(table)
    .update({ moderation_status: transition.nextStatus })
    .eq('id', input.targetId)
    .eq('moderation_status', current.moderationStatus)
    .select('id, moderation_status')
    .maybeSingle();

  if (updateError) throw new Error(updateError.message || 'update_failed');
  if (!updated) throw new Error('content_status_conflict');

  // Minimal audit row: restore previous status + notification dedupe. Not exposed as history UI.
  const { data: audit, error: auditError } = await admin
    .from('moderation_audit_log')
    .insert({
      actor_id: input.actorId,
      action: auditActionForContent(input.action),
      target_type: input.targetType,
      target_id: input.targetId,
      reason: message.message,
      public_reason: message.message,
      internal_note: null,
      report_id: input.reportId ?? null,
      previous_content_status: current.moderationStatus,
      new_content_status: transition.nextStatus,
      metadata: {},
    })
    .select('id')
    .single();

  if (auditError || !audit) {
    await admin
      .from(table)
      .update({ moderation_status: current.moderationStatus })
      .eq('id', input.targetId);
    throw new Error(auditError?.message || 'audit_failed');
  }

  const auditId = (audit as AuditRow).id;

  try {
    await insertNotification(admin, {
      recipientId: current.ownerId,
      type: ownerNotificationType(input.action),
      entityType: input.targetType,
      entityId: input.targetId,
      payload: userFacingMessagePayload(message.message),
      sourceEventId: auditId,
    });
  } catch {
    await admin
      .from('moderation_audit_log')
      .update({ metadata: { notification_failed: true } })
      .eq('id', auditId);
  }

  return {
    moderationStatus: transition.nextStatus,
    auditId,
    previousStatus: current.moderationStatus,
  };
}

export async function finalizeReport(
  admin: SupabaseClient,
  input: FinalizeReportInput,
): Promise<{ status: ReportStatus; auditId: string }> {
  const nextStatus = input.action as ReportStatus;

  const { data: report, error: loadError } = await admin
    .from('reports')
    .select('id, reporter_id, target_type, target_id, status')
    .eq('id', input.reportId)
    .maybeSingle();

  if (loadError || !report) throw new Error('report_not_found');

  let messageToReporter: string | null = null;
  if (requiresReporterMessage(input.action)) {
    const message = normalizeRequiredMessage(input.messageToReporter);
    if (!message.ok) throw new Error(message.error);
    messageToReporter = message.message;
  }

  const patch: { status: string; message_to_reporter?: string } = {
    status: nextStatus,
  };
  if (messageToReporter) {
    patch.message_to_reporter = messageToReporter;
  }

  const { data: updated, error: updateError } = await admin
    .from('reports')
    .update(patch)
    .eq('id', input.reportId)
    .select('id, reporter_id, target_type, target_id, status')
    .maybeSingle();

  if (updateError || !updated) throw new Error(updateError?.message || 'report_update_failed');

  const { data: audit, error: auditError } = await admin
    .from('moderation_audit_log')
    .insert({
      actor_id: input.actorId,
      action: auditActionForReport(nextStatus),
      target_type: 'report',
      target_id: input.reportId,
      reason: messageToReporter,
      public_reason: messageToReporter,
      internal_note: null,
      report_id: input.reportId,
      metadata: {
        previous_report_status: report.status,
      },
    })
    .select('id')
    .single();

  if (auditError || !audit) throw new Error(auditError?.message || 'audit_failed');

  const auditId = (audit as AuditRow).id;

  if (input.action !== 'reviewing' && messageToReporter) {
    try {
      await insertNotification(admin, {
        recipientId: report.reporter_id as string,
        type: reporterNotificationType(input.action),
        entityType: 'report',
        entityId: input.reportId,
        payload: userFacingMessagePayload(messageToReporter),
        sourceEventId: auditId,
      });
    } catch {
      await admin
        .from('moderation_audit_log')
        .update({
          metadata: {
            previous_report_status: report.status,
            notification_failed: true,
          },
        })
        .eq('id', auditId);
    }
  }

  // Also notify the content owner that a report on their content was reviewed
  // (no reporter identity; independent from hide/restore messages).
  if (input.action !== 'reviewing') {
    const targetType = report.target_type as string;
    const targetId = report.target_id as string;
    if (targetType === 'place' || targetType === 'post' || targetType === 'comment') {
      const table = TARGET_TABLE[targetType];
      const owner = table ? await resolveContentOwner(admin, table, targetId) : null;
      if (owner?.ownerId && owner.ownerId !== report.reporter_id) {
        await notifyUser(admin, {
          recipientId: owner.ownerId,
          type: 'content_report_reviewed',
          entityType: targetType,
          entityId: targetId,
          payload: {},
          sourceEventId: auditId,
        });
      }
    }
  }

  return { status: nextStatus, auditId };
}
