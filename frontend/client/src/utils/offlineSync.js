import { loadStorage, saveStorage } from '../data/mockData';

export function getSyncQueue(shopId) {
  return loadStorage(`chhotu_pos_${shopId}_sync_queue`, []);
}

export function enqueueSync(shopId, action) {
  const queue = getSyncQueue(shopId);
  const next = [...queue, { ...action, queuedAt: new Date().toISOString() }];
  saveStorage(`chhotu_pos_${shopId}_sync_queue`, next);
  return next;
}

export async function flushSyncQueue(shopId) {
  const queue = getSyncQueue(shopId);
  if (queue.length === 0) return { flushed: 0, remaining: [] };

  const remaining = [];
  let flushed = 0;

  for (const item of queue) {
    try {
      const res = await fetch(item.url, {
        method: item.method || 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: item.body ? JSON.stringify(item.body) : undefined
      });
      if (!res.ok) {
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
