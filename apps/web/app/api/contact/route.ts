import { NextResponse } from 'next/server';
import { z } from 'zod';

const bodySchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  topic: z.enum(['general', 'account', 'safety', 'partnership']),
  message: z.string().trim().min(20).max(5000),
});

/**
 * Contact delivery is optional. When CONTACT_WEBHOOK_URL is set, the payload
 * is POSTed as JSON. Without it we return 503 — never pretend the message was sent.
 */
export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: 'Validation failed' }, { status: 400 });
  }

  const webhook = process.env.CONTACT_WEBHOOK_URL?.trim();
  if (!webhook) {
    return NextResponse.json(
      { ok: false, reason: 'unavailable' },
      { status: 503 },
    );
  }

  try {
    const res = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: 'the-hidden-gems-web',
        ...parsed.data,
        receivedAt: new Date().toISOString(),
      }),
    });

    if (!res.ok) {
      return NextResponse.json({ ok: false, error: 'Delivery failed' }, { status: 502 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: 'Delivery failed' }, { status: 502 });
  }
}
