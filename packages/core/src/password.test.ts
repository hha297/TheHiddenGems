import { describe, expect, it } from 'vitest';
import {
  evaluatePassword,
  isPasswordValid,
  passwordStrength,
  passwordsMatch,
} from './password.js';

describe('password validation', () => {
  it('requires all five rules before validity', () => {
    expect(isPasswordValid('Short1!')).toBe(false);
    expect(isPasswordValid('longenough1!')).toBe(false);
    expect(isPasswordValid('LongEnough!')).toBe(false);
    expect(isPasswordValid('LongEnough1')).toBe(false);
    expect(isPasswordValid('LongEnough1!')).toBe(true);
  });

  it('derives strength from satisfied requirements', () => {
    expect(passwordStrength('')).toBe('empty');
    expect(passwordStrength('abc')).toBe('weak');
    expect(passwordStrength('Abcdef12')).toBe('fair');
    expect(passwordStrength('Abcdef12!')).toBe('strong');
  });

  it('checks confirm match', () => {
    expect(passwordsMatch('Abcdef12!', 'Abcdef12!')).toBe(true);
    expect(passwordsMatch('Abcdef12!', 'x')).toBe(false);
    expect(evaluatePassword('Abcdef12!').every((r) => r.satisfied)).toBe(true);
  });
});
