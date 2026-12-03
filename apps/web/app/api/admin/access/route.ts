import { NextResponse } from 'next/server';
import { getViewerAppRole } from '@/lib/admin-access';

/** Lightweight check so the UI can show a Moderation link for DB admins. */
export async function GET() {
  const viewer = await getViewerAppRole();
  if (!viewer.userId) {
    return NextResponse.json({ admin: false, role: 'user' }, { status: 401 });
  }
  return NextResponse.json({
    admin: viewer.role === 'admin',
    role: viewer.role,
  });
}
