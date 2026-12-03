/** Username rules shared by signup, profile edit, and settings. */
const USERNAME_RE = /^[a-z0-9_]{3,32}$/;

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function isUsernameValid(value: string): boolean {
  return USERNAME_RE.test(normalizeUsername(value));
}
