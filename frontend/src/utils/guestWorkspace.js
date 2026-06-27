const STORAGE_KEY = 'ai-sql-generator:guest-workspace';
export const GUEST_QUERY_LIMIT = 5;

const initialState = {
  count: 0,
  history: []
};

function isBrowser() {
  return typeof window !== 'undefined' && Boolean(window.localStorage);
}

export function readGuestWorkspace() {
  if (!isBrowser()) {
    return initialState;
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return initialState;
  }

  try {
    const parsed = JSON.parse(raw);
    return {
      count: Number(parsed.count) || 0,
      history: Array.isArray(parsed.history) ? parsed.history : []
    };
  } catch {
    return initialState;
  }
}

export function writeGuestWorkspace(state) {
  if (!isBrowser()) {
    return;
  }

  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      count: Number(state.count) || 0,
      history: Array.isArray(state.history) ? state.history : []
    })
  );
}

export function resetGuestWorkspace() {
  writeGuestWorkspace(initialState);
  return initialState;
}

export function addGuestQuery(entry) {
  const current = readGuestWorkspace();
  const next = {
    count: current.count + 1,
    history: [entry, ...current.history].slice(0, 10)
  };

  writeGuestWorkspace(next);
  return next;
}

