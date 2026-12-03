import { SavedReceipt } from '@/types/receipt';

function getStorageKey(userId: string): string {
  return `sa_saved_receipts_${userId}`;
}

export function readLocalReceipts(userId: string): SavedReceipt[] {
  if (typeof window === 'undefined' || !userId) return [];
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeLocalReceipts(userId: string, receipts: SavedReceipt[]): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(receipts.slice(0, 50)));
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadUserReceipts(
  userId: string,
  accessToken: string | null
): Promise<SavedReceipt[]> {
  const local = readLocalReceipts(userId);
  if (!accessToken) return local;

  try {
    const res = await fetch('/api/receipts', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return local;
    const json = await res.json();
    const remote: SavedReceipt[] = Array.isArray(json.data) ? json.data : [];

    // Merge remote and local deduplicated by id, newest first
    const byId = new Map<string, SavedReceipt>();
    for (const r of [...remote, ...local]) {
      if (!byId.has(r.id)) byId.set(r.id, r);
    }
    const merged = Array.from(byId.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    writeLocalReceipts(userId, merged);
    return merged;
  } catch {
    return local;
  }
}

export async function saveUserReceipt(
  userId: string,
  accessToken: string | null,
  receipt: Omit<SavedReceipt, 'id' | 'created_at' | 'user_id'> & { id?: string; created_at?: string }
): Promise<SavedReceipt> {
  const created: SavedReceipt = {
    ...receipt,
    id: receipt.id || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}`),
    user_id: userId,
    created_at: receipt.created_at || new Date().toISOString(),
  };

  const existing = readLocalReceipts(userId).filter((r) => r.id !== created.id);
  writeLocalReceipts(userId, [created, ...existing]);

  if (accessToken) {
    try {
      await fetch('/api/receipts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(created),
      });
    } catch {
      // Local copy is already persisted safely
    }
  }

  return created;
}

export async function deleteUserReceipt(
  userId: string,
  accessToken: string | null,
  receiptId: string
): Promise<void> {
  const next = readLocalReceipts(userId).filter((r) => r.id !== receiptId);
  writeLocalReceipts(userId, next);

  if (accessToken) {
    try {
      await fetch(`/api/receipts?id=${encodeURIComponent(receiptId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
    } catch {
      // Ignore network errors
    }
  }
}
