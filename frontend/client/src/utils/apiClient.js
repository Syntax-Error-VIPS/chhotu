export function createIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `idem_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function apiFetchWithAuth(url, options = {}, { token, refreshToken, onTokenRefreshed } = {}) {
  const headers = {
    ...(options.headers || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
  let res = await fetch(url, { ...options, headers });

  if (res.status === 401 && refreshToken) {
    try {
      const refRes = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken })
      });
      if (refRes.ok) {
        const data = await refRes.json();
        if (data?.token) {
          onTokenRefreshed?.(data.token, data.refreshToken || null);
          const retryHeaders = {
            ...(options.headers || {}),
            Authorization: `Bearer ${data.token}`
          };
          res = await fetch(url, { ...options, headers: retryHeaders });
        }
      }
    } catch {
      // Refresh failed; return original 401 response
    }
  }
  return res;
}
