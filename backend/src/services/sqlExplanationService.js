import { explainSQL } from './aiService.js';

export function buildExplanation(sql) {
  return explainSQL(sql);
}
