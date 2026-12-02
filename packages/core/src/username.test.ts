import { describe, expect, it } from 'vitest';
import { isUsernameValid, normalizeUsername } from './username.js';

describe('username', () => {
  it('normalizes and validates usernames', () => {
    expect(normalizeUsername('  Ada_Lovelace  ')).toBe('ada_lovelace');
    expect(isUsernameValid('ada_lovelace')).toBe(true);
    expect(isUsernameValid('ab')).toBe(false);
    expect(isUsernameValid('Bad-Name')).toBe(false);
    expect(isUsernameValid('ok_123')).toBe(true);
  });
});
