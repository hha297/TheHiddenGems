/**
 * Mobile OAuth landing page.
 * Must NOT exchange the auth code — Expo openAuthSessionAsync captures
 * ?code= / #access_token= from this URL and the app finishes the session.
 */
export default function NativeAuthCallbackPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-2 bg-[var(--color-background,#F3F2EA)] px-6 text-center text-[var(--color-body,#1a1a1a)]">
      <p className="text-base font-medium">Returning to The Hidden Gems…</p>
      <p className="text-sm opacity-70">You can close this window if the app does not open automatically.</p>
    </main>
  );
}
