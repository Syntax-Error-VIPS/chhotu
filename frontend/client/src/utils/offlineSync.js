import { loadStorage, saveStorage } from '../data/mockData';
import { apiFetchWithAuth, createIdempotencyKey } from './apiClient';

export function getSyncQueue(shopId) {
  return loadStorage(`chhotu_pos_${shopId}_sync_queue`, []);
}

export function getFailedSyncQueue(shopId) {
  return loadStorage(`chhotu_pos_${shopId}_failed_queue`, []);
}

export function clearFailedSyncQueue(shopId) {
  saveStorage(`chhotu_pos_${shopId}_failed_queue`, []);
  return [];
}

export function enqueueSync(shopId, action) {
  const queue = getSyncQueue(shopId);
  const opId = action.opId || `op_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const idempotencyKey = action.idempotencyKey || createIdempotencyKey();
  const next = [...queue, { ...action, opId, idempotencyKey, queuedAt: new Date().toISOString() }];
  saveStorage(`chhotu_pos_${shopId}_sync_queue`, next);
  return next;
}

export function removeSyncByOpId(shopId, opId) {
  if (!opId) return getSyncQueue(shopId);
  const next = getSyncQueue(shopId).filter(item => item.opId !== opId);
  saveStorage(`chhotu_pos_${shopId}_sync_queue`, next);
  return next;
}

export async function flushSyncQueue(shopId, authToken = null, authOpts = {}) {
  const queue = getSyncQueue(shopId);
  if (queue.length === 0) {
    return { flushed: 0, remaining: [], failed: getFailedSyncQueue(shopId) };
  }

  const remaining = [];
  const failed = [...getFailedSyncQueue(shopId)];
  let flushed = 0;

  for (const item of queue) {
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (item.idempotencyKey) headers['X-Idempotency-Key'] = item.idempotencyKey;
      const res = await apiFetchWithAuth(
        item.url,
        {
          method: item.method || 'POST',
          headers,
          body: item.body ? JSON.stringify(item.body) : undefined
        },
        { token: authToken, ...authOpts }
      );
      if (res.ok) {
        flushed += 1;
      } else if (res.status === 401 || res.status === 429 || res.status >= 500) {
        // Keep retryable items (transient outage, rate limit, or re-auth needed)
        remaining.push(item);
      } else {
        // Surface rejected 4xx mutations cleanly instead of dropping silently
        const err = await res.json().catch(() => ({}));
        failed.push({
          ...item,
          error: err?.detail || `Rejected (HTTP ${res.status})`,
          failedAt: new Date().toISOString()
        });
      }
    } catch {
      remaining.push(item);
    }
  }

  saveStorage(`chhotu_pos_${shopId}_sync_queue`, remaining);
  saveStorage(`chhotu_pos_${shopId}_failed_queue`, failed);
  return { flushed, remaining, failed };
}
