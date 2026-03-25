// Storage layer for Internal Stability Profiler
// Separate IndexedDB database — all data stays on device
// No cloud dependencies.

import type { StabilityProfile } from "./profiler-engine";

const DB_NAME = "loom-profiler-db";
const DB_VERSION = 1;
const PROFILE_STORE = "profiles";

let dbInstance: IDBDatabase | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbInstance) return Promise.resolve(dbInstance);
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROFILE_STORE)) {
        const store = db.createObjectStore(PROFILE_STORE, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt", { unique: false });
        store.createIndex("name", "name", { unique: false });
        store.createIndex("shape", "shape", { unique: false });
      }
    };

    request.onsuccess = () => {
      dbInstance = request.result;
      dbInstance.onclose = () => { dbInstance = null; };
      dbInstance.onversionchange = () => { dbInstance!.close(); dbInstance = null; };
      resolve(dbInstance);
    };
    request.onerror = () => reject(request.error);
  });
}

// ── Profile CRUD ────────────────────────────────────────

export async function saveProfile(profile: StabilityProfile): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROFILE_STORE, "readwrite");
    tx.objectStore(PROFILE_STORE).put(profile);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllProfiles(): Promise<StabilityProfile[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROFILE_STORE, "readonly");
    const store = tx.objectStore(PROFILE_STORE);
    const index = store.index("createdAt");
    const request = index.openCursor(null, "prev"); // newest first
    const results: StabilityProfile[] = [];

    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor) {
        results.push(cursor.value as StabilityProfile);
        cursor.continue();
      } else {
        resolve(results);
      }
    };
    request.onerror = () => reject(request.error);
  });
}

export async function getProfileById(id: string): Promise<StabilityProfile | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROFILE_STORE, "readonly");
    const request = tx.objectStore(PROFILE_STORE).get(id);
    request.onsuccess = () => resolve(request.result as StabilityProfile | undefined);
    request.onerror = () => reject(request.error);
  });
}

export async function deleteProfile(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROFILE_STORE, "readwrite");
    tx.objectStore(PROFILE_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getProfileCount(): Promise<number> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROFILE_STORE, "readonly");
    const request = tx.objectStore(PROFILE_STORE).count();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// ── Export Utility ──────────────────────────────────────

export async function exportProfileAsJSON(id: string): Promise<string | null> {
  const profile = await getProfileById(id);
  if (!profile) return null;
  return JSON.stringify(profile, null, 2);
}

export async function exportAllProfilesAsJSON(): Promise<string> {
  const profiles = await getAllProfiles();
  return JSON.stringify(profiles, null, 2);
}
