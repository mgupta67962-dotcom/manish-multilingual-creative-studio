import type { TemplateDesign } from "./templates";
export type StudioLibrary = { id: "library"; favourites: string[]; recent: string[]; custom: TemplateDesign[] };
export const emptyLibrary = (): StudioLibrary => ({ id: "library", favourites: [], recent: [], custom: [] });
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("manish-ai-templates", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("studio", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("Local template storage could not be opened."));
  });
}
export async function readLibrary(): Promise<StudioLibrary> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("studio", "readonly");
    const request = transaction.objectStore("studio").get("library");
    request.onsuccess = () => resolve(request.result ?? emptyLibrary());
    request.onerror = () => reject(new Error("Saved templates could not be read."));
    transaction.oncomplete = () => db.close();
  });
}
export async function writeLibrary(library: StudioLibrary) {
  const db = await open();
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction("studio", "readwrite");
    transaction.objectStore("studio").put(library);
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = () => { db.close(); reject(new Error("Could not save on this device. Local storage may be full.")); };
  });
}
export function saveCustom(library: StudioLibrary, design: TemplateDesign): StudioLibrary {
  return { ...library, custom: [design, ...library.custom.filter(item => item.id !== design.id)] };
}