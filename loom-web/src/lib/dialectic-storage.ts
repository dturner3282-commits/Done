// Storage layer for Dialectical Resolution Engine
// Extends the existing IndexedDB with new object stores for sessions and gravity wells
// No cloud dependencies. All data stays on device.

import type {
  DialecticalSession,
  GravityWell,
} from "./resolution-engine";

const DB_NAME = "loom-dialectic-db";
const DB_VERSION = 1;
const SESSION_STORE = "sessions";
const WELL_STORE = "gravity_wells";

let dbInstance: IDBDatabase | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbInstance) return Promise.resolve(dbInstance);
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(SESSION_STORE)) {
        const store = db.createObjectStore(SESSION_STORE, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt", { unique: false });
        store.createIndex("status", "status", { unique: false });
        store.createIndex("domain", "claim.domain", { unique: false });
      }
      if (!db.objectStoreNames.contains(WELL_STORE)) {
        const store = db.createObjectStore(WELL_STORE, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt", { unique: false });
        store.createIndex("status", "status", { unique: false });
        store.createIndex("domain", "domain", { unique: false });
        store.createIndex("mass", "mass", { unique: false });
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

// ── Session CRUD ───────────────────────────────────────

export async function saveSession(session: DialecticalSession): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SESSION_STORE, "readwrite");
    tx.objectStore(SESSION_STORE).put(session);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllSessions(): Promise<DialecticalSession[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SESSION_STORE, "readonly");
    const store = tx.objectStore(SESSION_STORE);
    const index = store.index("createdAt");
    const request = index.openCursor(null, "prev"); // newest first
    const results: DialecticalSession[] = [];

    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor) {
        results.push(cursor.value as DialecticalSession);
        cursor.continue();
      } else {
        resolve(results);
      }
    };
    request.onerror = () => reject(request.error);
  });
}

export async function getSessionById(id: string): Promise<DialecticalSession | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SESSION_STORE, "readonly");
    const request = tx.objectStore(SESSION_STORE).get(id);
    request.onsuccess = () => resolve(request.result as DialecticalSession | undefined);
    request.onerror = () => reject(request.error);
  });
}

export async function deleteSession(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SESSION_STORE, "readwrite");
    tx.objectStore(SESSION_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getSessionCount(): Promise<number> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SESSION_STORE, "readonly");
    const request = tx.objectStore(SESSION_STORE).count();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// ── Gravity Well CRUD ──────────────────────────────────

export async function saveWell(well: GravityWell): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(WELL_STORE, "readwrite");
    tx.objectStore(WELL_STORE).put(well);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllWells(): Promise<GravityWell[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(WELL_STORE, "readonly");
    const store = tx.objectStore(WELL_STORE);
    const index = store.index("createdAt");
    const request = index.openCursor(null, "prev"); // newest first
    const results: GravityWell[] = [];

    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor) {
        results.push(cursor.value as GravityWell);
        cursor.continue();
      } else {
        resolve(results);
      }
    };
    request.onerror = () => reject(request.error);
  });
}

export async function getActiveWells(): Promise<GravityWell[]> {
  const wells = await getAllWells();
  return wells.filter((w) => w.status === "ACTIVE");
}

export async function getWellById(id: string): Promise<GravityWell | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(WELL_STORE, "readonly");
    const request = tx.objectStore(WELL_STORE).get(id);
    request.onsuccess = () => resolve(request.result as GravityWell | undefined);
    request.onerror = () => reject(request.error);
  });
}

export async function deleteWell(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(WELL_STORE, "readwrite");
    tx.objectStore(WELL_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getWellCount(): Promise<number> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(WELL_STORE, "readonly");
    const request = tx.objectStore(WELL_STORE).count();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
