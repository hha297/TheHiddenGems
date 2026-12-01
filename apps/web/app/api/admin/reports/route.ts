import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

function parseAdminEmails(): Set<string> {
  const raw = process.env.ADMIN_EMAILS?.trim();
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean),
  );
}

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }

  const admins = parseAdminEmails();
  if (!admins.has(user.email.toLowerCase())) {
    return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  }

  const admin = createAdminClient();
  if (!admin) {
    return {
      error: NextResponse.json({ error: 'Admin client not configured' }, { status: 503 }),
    };
  }

  return { admin, user };
}

export async function GET() {
  const auth = await requireAdmin();
  if ('error' in auth && auth.error) return auth.error;

  const { admin } = auth as { admin: NonNullable<ReturnType<typeof createAdminClient>> };

  const { data, error } = await admin
    .from('reports')
    .select(
      'id, reporter_id, target_type, target_id, reason, details, status, created_at',
    )
    .in('status', ['open', 'reviewing'])
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ reports: data ?? [] });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if ('error' in auth && auth.error) return auth.error;

  const { admin } = auth as { admin: NonNullable<ReturnType<typeof createAdminClient>> };

  let body: { id?: string; status?: string; notes?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const id = body.id?.trim();
  const status = body.status?.trim();
  if (!id || !status) {
    return NextResponse.json({ error: 'Missing id or status' }, { status: 400 });
  }

  const allowed = new Set(['open', 'reviewing', 'resolved', 'dismissed']);
  if (!allowed.has(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }

  const patch: { status: string; details?: string } = { status };
  if (typeof body.notes === 'string' && body.notes.trim()) {
    patch.details = body.notes.trim();
  }

  const { data, error } = await admin.from('reports').update(patch).eq('id', id).select().maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ report: data });
}