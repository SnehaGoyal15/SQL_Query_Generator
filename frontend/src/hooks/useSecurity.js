export function useSecurity() {
  const hasSensitiveWords = (value) => /\b(drop|truncate|alter|grant|revoke)\b/i.test(String(value || ''));

  return {
    hasSensitiveWords
  };
}

