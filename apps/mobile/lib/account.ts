import { apiFetch } from '@/lib/api-client';
import { getMobileSupabaseClient } from '@/lib/supabase';

export async function exportAccountData(): Promise<string> {
  const response = await apiFetch('/api/account/export', { method: 'GET' });
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(payload.error || 'export_failed');
  }
  return response.text();
}

export async function deleteAccount(): Promise<void> {
  const response = await apiFetch('/api/account/delete', {
    method: 'POST',
    body: JSON.stringify({ confirmationPhrase: 'DELETE' }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(payload.error || 'delete_failed');
  }
  const supabase = getMobileSupabaseClient();
  await supabase.auth.signOut({ scope: 'local' });
}
