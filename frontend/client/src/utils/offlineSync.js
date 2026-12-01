import { loadStorage, saveStorage } from '../data/mockData';
import { createIdempotencyKey } from './apiClient';

export function getSyncQueue(shopId) {
  return loadStorage(`chhotu_pos_${shopId}_sync_queue`, []);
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

export async function flushSyncQueue(shopId, authToken = null) {
  const queue = getSyncQueue(shopId);
  if (queue.length === 0) return { flushed: 0, remaining: [] };

  const remaining = [];
  let flushed = 0;

  for (const item of queue) {
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      if (item.idempotencyKey) headers['X-Idempotency-Key'] = item.idempotencyKey;
      const res = await fetch(item.url, {
        method: item.method || 'POST',
        headers,
        body: item.body ? JSON.stringify(item.body) : undefined
      });
      if (!res.ok && res.status >= 500) {
        remaining.push(item);
      } else {
        flushed += 1;
      }
    } catch {
      remaining.push(item);
    }
  }

  saveStorage(`chhotu_pos_${shopId}_sync_queue`, remaining);
  return { flushed, remaining };
}
