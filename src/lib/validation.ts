export const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;

export function normalizeUsernameInput(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
}

export interface PasswordStrengthReport {
  minLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  score: number;
  label: 'Weak' | 'Fair' | 'Strong';
  isStrong: boolean;
}

export function evaluatePasswordStrength(password: string): PasswordStrengthReport {
  const minLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  const checks = [minLength, hasUpper, hasLower, hasNumber, hasSpecial];
  const score = checks.filter(Boolean).length;
  const isStrong = score === 5;
  const label: PasswordStrengthReport['label'] =
    isStrong ? 'Strong' : score >= 3 ? 'Fair' : 'Weak';

  return {
    minLength,
    hasUpper,
    hasLower,
    hasNumber,
    hasSpecial,
    score,
    label,
    isStrong,
  };
}
