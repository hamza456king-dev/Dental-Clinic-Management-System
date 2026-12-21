export type PasswordStrengthTier = 'weak' | 'fair' | 'good' | 'strong';

export interface PasswordPolicyResult {
  minLength: boolean;
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  score: number; // 0..4
  tier: PasswordStrengthTier;
  isValid: boolean;
}

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_REGEX = /^[+\d][\d\s()-]{6,20}$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_REGEX.test(value.trim());
}

export function isValidPhone(value: string): boolean {
  return PHONE_REGEX.test(value.trim());
}

export function validatePasswordPolicy(password: string): PasswordPolicyResult {
  const minLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecial = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(password);

  const checksPassed = [minLength, hasUppercase, hasLowercase, hasNumber, hasSpecial].filter(Boolean).length;

  let score = 0;
  if (password.length > 0) {
    if (!minLength || checksPassed <= 2) {
      score = 1;
    } else if (checksPassed === 3) {
      score = 2;
    } else if (checksPassed === 4) {
      score = 3;
    } else {
      score = password.length >= 12 ? 4 : 4;
    }
  }

  let tier: PasswordStrengthTier = 'weak';
  if (score >= 4) tier = 'strong';
  else if (score === 3) tier = 'good';
  else if (score === 2) tier = 'fair';

  const isValid = minLength && hasUppercase && hasLowercase && hasNumber && hasSpecial;

  return {
    minLength,
    hasUppercase,
    hasLowercase,
    hasNumber,
    hasSpecial,
    score,
    tier,
    isValid,
  };
}
