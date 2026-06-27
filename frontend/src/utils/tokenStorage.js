const SESSION_KEY = 'ai-sql-generator-session';

function getWindowStorage() {
  if (typeof window === 'undefined') {
    return null;
  }

  return window.localStorage;
}

export function getStoredSession() {
  const storage = getWindowStorage();
  if (!storage) {
    return null;
  }

  const raw = storage.getItem(SESSION_KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setStoredSession(session) {
  const storage = getWindowStorage();
  if (!storage) {
    return;
  }

  if (!session) {
    storage.removeItem(SESSION_KEY);
    return;
  }

  storage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearStoredSession() {
  setStoredSession(null);
}

export function getStoredToken() {
  return getStoredSession()?.token || null;
}

