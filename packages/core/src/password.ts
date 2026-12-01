export type PasswordRequirementId =
  | 'minLength'
  | 'uppercase'
  | 'lowercase'
  | 'number'
  | 'special';

export type PasswordRequirementResult = {
  id: PasswordRequirementId;
  satisfied: boolean;
};

export type PasswordStrength = 'empty' | 'weak' | 'fair' | 'strong';

const SPECIAL_PATTERN = /[^A-Za-z0-9]/;

export const PASSWORD_REQUIREMENT_IDS: PasswordRequirementId[] = [
  'minLength',
  'uppercase',
  'lowercase',
  'number',
  'special',
];

/** Evaluate the five registration password rules (no debounce — call on every keystroke). */
export function evaluatePassword(password: string): PasswordRequirementResult[] {
  return [
    { id: 'minLength', satisfied: password.length >= 8 },
    { id: 'uppercase', satisfied: /[A-Z]/.test(password) },
    { id: 'lowercase', satisfied: /[a-z]/.test(password) },
    { id: 'number', satisfied: /\d/.test(password) },
    { id: 'special', satisfied: SPECIAL_PATTERN.test(password) },
  ];
}

export function isPasswordValid(password: string): boolean {
  return evaluatePassword(password).every((item) => item.satisfied);
}

/** Strength is derived only from the requirement checklist — not length alone. */
export function passwordStrength(password: string): PasswordStrength {
  if (!password) return 'empty';
  const passed = evaluatePassword(password).filter((item) => item.satisfied).length;
  if (passed >= 5) return 'strong';
  if (passed >= 3) return 'fair';
  return 'weak';
}

export function passwordsMatch(password: string, confirmPassword: string): boolean {
  return password.length > 0 && password === confirmPassword;
}
