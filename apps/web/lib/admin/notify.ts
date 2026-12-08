import type { SupabaseClient } from '@supabase/supabase-js';
import { assertNoPrivateLeak } from '@/lib/admin/moderation-lifecycle';

export type AdminNotificationType =
  | 'place_suggestion_approved'
  | 'place_suggestion_rejected'
  | 'place_suggestion_applied'
  | 'place_suggestion_declined'
  | 'place_suggestion_conflict'
  | 'place_suggestion_received'
  | 'place_suggestion_admin_review'
  | 'place_verified'
  | 'place_verification_revoked'
  | 'place_needs_review'
  | 'content_report_reviewed'
  | 'report_resolved'
  | 'report_dismissed'
  | 'content_hidden'
  | 'content_restored'
  | 'content_removed';

type NotifyInput = {
  recipientId: string;
  type: AdminNotificationType | string;
  entityType: 'place' | 'post' | 'comment' | 'report' | 'user' | null;
  entityId: string | null;
  payload?: Record<string, string | undefined>;
  sourceEventId: string;
  actorId?: string | null;
};

function cleanPayload(
  payload: Record<string, string | undefined> | undefined,
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!payload) return out;
  for (const [key, value] of Object.entries(payload)) {
    if (typeof value === 'string' && value.trim()) out[key] = value;
  }
  assertNoPrivateLeak(out);
  return out;
}

/** Inserts a notification; ignores duplicates; logs other failures. */
export async function notifyUser(
  admin: SupabaseClient,
  input: NotifyInput,
): Promise<boolean> {
  if (!input.recipientId || !input.sourceEventId) return false;

  const { error } = await admin.from('notifications').insert({
    recipient_id: input.recipientId,
    actor_id: input.actorId ?? null,
    type: input.type,
    entity_type: input.entityType,
    entity_id: input.entityId,
    payload: cleanPayload(input.payload),
    source_event_id: input.sourceEventId,
    is_read: false,
  });

  if (error) {
    if (error.code === '23505') return true;
    console.error('[notifyUser] insert failed', input.type, error.message);
    return false;
  }
  return true;
}

export async function notifyMany(
  admin: SupabaseClient,
  rows: NotifyInput[],
): Promise<void> {
  await Promise.all(rows.map((row) => notifyUser(admin, row)));
}
