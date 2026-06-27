import { validationRules } from '../constants/validationRules.js';

export function isValidEmail(email) {
  return validationRules.email.test(String(email || '').trim());
}

export function isNonEmpty(value) {
  return String(value || '').trim().length > 0;
}

export function isValidPrompt(value) {
  return String(value || '').trim().length >= validationRules.promptMinLength;
}

