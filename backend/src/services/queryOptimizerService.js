export function optimizeQuery(sql) {
  const normalized = String(sql || '').trim();
  const suggestions = [];

  if (!normalized) {
    suggestions.push('Provide SQL before optimizing.');
  }

  if (/\bSELECT\s+\*/i.test(normalized)) {
    suggestions.push('Replace SELECT * with explicit columns where possible.');
  }

  if (!/\bWHERE\b/i.test(normalized) && /\bSELECT\b/i.test(normalized)) {
    suggestions.push('Consider adding a WHERE clause if the query can be narrowed.');
  }

  return {
    sql: normalized,
    suggestions
  };
}
