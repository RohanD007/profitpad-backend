// Persists the unlocked per-user DEK (see lib/encryption.ts) across page
// reloads / dev-server restarts within the same browser, using IndexedDB —
// the only browser storage that can hold a real CryptoKey object via
// structured clone (localStorage can only hold strings, which would mean
// exporting raw key bytes into plaintext-readable storage).
//
// Why this exists: Supabase persists the *session* in localStorage across
// reloads, so `user` comes back automatically — but the DEK only ever lived
// in memory (set inside signIn/signUp) and vanished on refresh. That meant
// "Save this idea" and everything else that needs `dek` silently no-op'd
// after any reload, because ProtectedRoute only ever checked `user`, not
// `dek`. This is the fix: cache the unlocked key here on unlock, restore it
// on mount, and only fall back to asking for the password again
// (EncryptionUnlockGate) when this browser has never unlocked for that user
// (new device/browser, or storage was cleared).

const DB_NAME = "romiia-keystore";
const STORE = "deks";
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function storeKey(userId: string, key: CryptoKey): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(key, userId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // IndexedDB unavailable (private browsing, etc.) — non-fatal, the user
    // just has to re-enter their password after each reload instead.
  }
}

export async function loadKey(userId: string): Promise<CryptoKey | null> {
  try {
    const db = await openDb();
    const key = await new Promise<CryptoKey | null>((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(userId);
      req.onsuccess = () => resolve((req.result as CryptoKey) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return key;
  } catch {
    return null;
  }
}

export async function clearKey(userId: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(userId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // no-op
  }
}
