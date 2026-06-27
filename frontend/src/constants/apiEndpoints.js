export const apiEndpoints = {
  auth: {
    register: '/auth/register',
    login: '/auth/login',
    verifyOtp: '/auth/verify-otp',
    me: '/auth/me'
  },
  sql: {
    generate: '/sql/generate',
    explain: '/sql/explain',
    validate: '/sql/validate',
    alternatives: '/sql/alternatives',
    execute: '/sql/execute'
  },
  history: '/history',
  admin: '/admin'
};
