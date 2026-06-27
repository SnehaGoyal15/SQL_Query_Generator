const allowedOperations = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'ALTER', 'DROP', 'USE'];

export function validateSQL(sql) {
  const normalized = String(sql || '').trim();
  const upper = normalized.toUpperCase();
  const warnings = [];
  const issues = [];

  if (!normalized) {
    issues.push('SQL is empty.');
  }

  const operation = allowedOperations.find((candidate) => upper.startsWith(candidate)) || 'OTHER';

  if (operation === 'OTHER') {
    issues.push('SQL must start with a supported operation.');
  }

  if (/\bTRUNCATE\b/i.test(normalized)) {
    warnings.push('Truncate statements are not supported by the current safety rules.');
  }

  if (/\bDROP\b/i.test(normalized)) {
    warnings.push('Drop statements are high risk and should be reviewed carefully.');
  }

  if (/\bALTER\b/i.test(normalized)) {
    warnings.push('Alter statements can change schema structure.');
  }

  if (/\bUSE\b/i.test(normalized)) {
    warnings.push('Use statements switch the active database.');
  }

  return {
    valid: issues.length === 0,
    operation,
    warnings,
    issues
  };
}
