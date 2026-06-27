import { randomInt } from 'node:crypto';

export function generateOtp(length = 6) {
  if (length <= 0) {
    return '';
  }

  const min = 10 ** (length - 1);
  const max = 10 ** length;
  return String(randomInt(min, max));
}

