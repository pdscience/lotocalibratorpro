export interface DrawRecord {
  concurso: number;
  data: string;
  dezenas: number[];
  acumulado?: boolean;
  valorEstimadoProximoConcurso?: number;
  fonte?: 'oficial-caixa' | 'api-publica' | 'cache-local' | 'manual';
  fetchedAt: string;
}

export interface SavedBetBatch {
  id: string;
  label: string;
  source: 'Calibrador' | 'Fechamento';
  strategyLabel?: string;
  concursoAlvo?: number;
  games: number[][];
  costPerGame: number;
  totalCost: number;
  createdAt: string;
  syncStatus: 'pending' | 'synced';
  syncedAt?: string;
}

const DB_NAME = 'lotocalibrador_pro_db';
const DB_VERSION = 1;
const STORE_BETS = 'saved_bets';
const STORE_DRAWS = 'draw_history';

const LS_BASE_GAMES_KEY = 'loto_calibrador_base_games_v1';
const LS_LAST_DRAW_KEY = 'loto_calibrador_last_draw_v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível neste ambiente.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BETS)) {
        const store = db.createObjectStore(STORE_BETS, {keyPath: 'id'});
        store.createIndex('createdAt', 'createdAt', {unique: false});
        store.createIndex('syncStatus', 'syncStatus', {unique: false});
      }
      if (!db.objectStoreNames.contains(STORE_DRAWS)) {
        db.createObjectStore(STORE_DRAWS, {keyPath: 'concurso'});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Erro ao abrir banco local.'));
  });
}

export async function getAllSavedBets(): Promise<SavedBetBatch[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_BETS, 'readonly');
      const store = tx.objectStore(STORE_BETS);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as SavedBetBatch[]) ?? [];
        items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveBetBatch(batch: SavedBetBatch): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BETS, 'readwrite');
    tx.objectStore(STORE_BETS).put(batch);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteBetBatch(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BETS, 'readwrite');
    tx.objectStore(STORE_BETS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function markBetsSynced(ids: string[], syncedAt: string): Promise<void> {
  if (ids.length === 0) return;
  const db = await openDb();
  const idSet = new Set(ids);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BETS, 'readwrite');
    const store = tx.objectStore(STORE_BETS);
    const req = store.getAll();
    req.onsuccess = () => {
      const items = (req.result as SavedBetBatch[]) ?? [];
      for (const item of items) {
        if (idSet.has(item.id)) {
          store.put({...item, syncStatus: 'synced', syncedAt});
        }
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveDrawToCache(draw: DrawRecord): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_DRAWS, 'readwrite');
      tx.objectStore(STORE_DRAWS).put(draw);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal
  }
}

export async function getAllCachedDraws(): Promise<DrawRecord[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_DRAWS, 'readonly');
      const req = tx.objectStore(STORE_DRAWS).getAll();
      req.onsuccess = () => {
        const items = (req.result as DrawRecord[]) ?? [];
        items.sort((a, b) => b.concurso - a.concurso);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function syncPendingBetsWithServer(): Promise<{syncedCount: number; syncedAt?: string}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {syncedCount: 0};
  }
  const all = await getAllSavedBets();
  const pending = all.filter((b) => b.syncStatus === 'pending');
  if (pending.length === 0) {
    return {syncedCount: 0};
  }

  const res = await fetch('/api/sync/bets', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({batches: pending}),
  });
  if (!res.ok) {
    throw new Error('Falha ao sincronizar com o servidor.');
  }
  const data = (await res.json()) as {syncedIds: string[]; syncedAt: string};
  await markBetsSynced(data.syncedIds, data.syncedAt);
  return {syncedCount: data.syncedIds.length, syncedAt: data.syncedAt};
}

export function loadStoredBaseGames(fallback: number[][]): number[][] {
  try {
    const raw = localStorage.getItem(LS_BASE_GAMES_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function saveStoredBaseGames(games: number[][]): void {
  try {
    localStorage.setItem(LS_BASE_GAMES_KEY, JSON.stringify(games));
  } catch {
    // Ignore quota errors
  }
}

export function loadStoredLastDraw(): DrawRecord | null {
  try {
    const raw = localStorage.getItem(LS_LAST_DRAW_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DrawRecord;
    if (parsed && Array.isArray(parsed.dezenas) && parsed.dezenas.length === 15) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredLastDraw(draw: DrawRecord | null): void {
  try {
    if (!draw) {
      localStorage.removeItem(LS_LAST_DRAW_KEY);
    } else {
      localStorage.setItem(LS_LAST_DRAW_KEY, JSON.stringify(draw));
    }
  } catch {
    // Ignore
  }
}
