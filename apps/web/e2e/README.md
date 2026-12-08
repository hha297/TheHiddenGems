# Web E2E tests (Playwright)

## What runs without credentials

- Public page smoke (`/`, `/sign-in`, `/sign-up`, `/collections`)
- Unauthenticated API guards for `/api/account/export` and `/api/account/delete`

## What needs local credentials / services

Set these env vars to enable fuller flows (otherwise tests skip):

| Variable | Purpose |
| --- | --- |
| `E2E_BASE_URL` | Override base URL (default `http://127.0.0.1:3000`) |
| `E2E_USER_EMAIL` / `E2E_USER_PASSWORD` | Existing test account for signed-in flows |
| Cloudinary + Supabase as for local web | Create place/post/upload/collection |

## Manual verification still required

1. Create Place + media upload + cancel/cleanup
2. Create Post/contribution
3. Collection create / edit / reorder / save public collection
4. Account export download contents
5. Account delete end-to-end (destructive — use disposable account)

## Commands

```bash
pnpm --filter @hiddengems/web exec playwright install chromium
pnpm --filter @hiddengems/web test:e2e
```
