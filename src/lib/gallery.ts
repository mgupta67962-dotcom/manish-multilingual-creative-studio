// Browser-only gallery stored in IndexedDB (this device only, no account).
export type Creation = { id: string; kind: "image" | "video"; title: string; blob: Blob; createdAt: number };
const DB = "manish-ai";
function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("creations", { keyPath: "id" });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((res, rej) => {
    const req = fn(db.transaction("creations", mode).objectStore("creations"));
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}
export const saveCreation = (c: Omit<Creation, "id" | "createdAt">) =>
  tx("readwrite", (s) => s.put({ ...c, id: crypto.randomUUID(), createdAt: Date.now() }));
export const listCreations = async () =>
  ((await tx("readonly", (s) => s.getAll())) as Creation[]).sort((a, b) => b.createdAt - a.createdAt);
export const deleteCreation = (id: string) => tx("readwrite", (s) => s.delete(id));

export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export const b64ToBlob = (b64: string, type = "image/png") =>
  new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type });
