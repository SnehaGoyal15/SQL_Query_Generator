import OpenAI from 'openai';

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/';
const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
const DEFAULT_OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

function hasValue(value) {
  return Boolean(String(value || '').trim());
}

function normalizeProvider(value) {
  return String(value || 'auto').trim().toLowerCase();
}

export function resolveAIProvider(preferredProvider = process.env.AI_PROVIDER || 'auto') {
  const requested = normalizeProvider(preferredProvider);
  const hasGemini = hasValue(process.env.GEMINI_API_KEY);
  const hasOpenAI = hasValue(process.env.OPENAI_API_KEY);

  if (requested === 'gemini') {
    return hasGemini
      ? {
          provider: 'gemini',
          apiKey: process.env.GEMINI_API_KEY.trim(),
          model: DEFAULT_GEMINI_MODEL,
          baseURL: GEMINI_BASE_URL
        }
      : null;
  }

  if (requested === 'openai') {
    return hasOpenAI
      ? {
          provider: 'openai',
          apiKey: process.env.OPENAI_API_KEY.trim(),
          model: DEFAULT_OPENAI_MODEL,
          baseURL: null
        }
      : null;
  }

  if (hasGemini) {
    return {
      provider: 'gemini',
      apiKey: process.env.GEMINI_API_KEY.trim(),
      model: DEFAULT_GEMINI_MODEL,
      baseURL: GEMINI_BASE_URL
    };
  }

  if (hasOpenAI) {
    return {
      provider: 'openai',
      apiKey: process.env.OPENAI_API_KEY.trim(),
      model: DEFAULT_OPENAI_MODEL,
      baseURL: null
    };
  }

  return null;
}

export function createAIClient(preferredProvider = process.env.AI_PROVIDER || 'auto') {
  const config = resolveAIProvider(preferredProvider);

  if (!config) {
    return null;
  }

  if (config.provider === 'gemini') {
    return {
      ...config,
      client: new OpenAI({
        apiKey: config.apiKey,
        baseURL: config.baseURL
      })
    };
  }

  return {
    ...config,
    client: new OpenAI({
      apiKey: config.apiKey
    })
  };
}

export function createOpenAIClient(apiKey = process.env.OPENAI_API_KEY) {
  if (!apiKey) {
    return null;
  }

  return new OpenAI({ apiKey });
}
