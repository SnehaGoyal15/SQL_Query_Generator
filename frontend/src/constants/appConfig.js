const runtimeConfig = typeof window !== 'undefined' && window.__APP_CONFIG__ ? window.__APP_CONFIG__ : {};

export const appConfig = {
  name: runtimeConfig.APP_NAME || 'AI SQL Generator',
  apiBaseUrl: runtimeConfig.API_BASE_URL || 'http://localhost:5000/api'
};
