import type { ChatMessage } from "./chat";

export type Conversation = {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  mode: "chat" | "advanced";
};

const DB_NAME = "manish-ai-chat-history";
const STORE = "conversations";
const DB_VERSION = 1;

function openChatDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt");
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function createConversationId(): string {
  return globalThis.crypto?.randomUUID?.() ??
    `chat-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export async function saveConversation(
  conversation: Conversation
): Promise<void> {
  const db = await openChatDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(conversation);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = () => { db.close(); reject(tx.error); };
  });
}

export async function listConversations(): Promise<Conversation[]> {
  const db = await openChatDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).getAll();
    request.onsuccess = () => {
      db.close();
      resolve((request.result as Conversation[]).sort(
        (a, b) => b.updatedAt - a.updatedAt
      ));
    };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}

export async function getConversation(
  id: string
): Promise<Conversation | undefined> {
  const db = await openChatDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).get(id);
    request.onsuccess = () => { db.close(); resolve(request.result); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}

export async function deleteConversation(id: string): Promise<void> {
  const db = await openChatDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function renameConversation(
  id: string,
  title: string
): Promise<void> {
  const conversation = await getConversation(id);
  if (!conversation) return;
  await saveConversation({
    ...conversation,
    title: title.trim() || "New Chat",
    updatedAt: Date.now(),
  });
}

export async function migrateLegacyConversation(
  mode: "chat" | "advanced"
): Promise<void> {
  if (typeof window === "undefined") return;

  const marker = `manish-ai-${mode}-migration-v1`;
  const storage = mode === "chat" ? sessionStorage : localStorage;

  if (storage.getItem(marker)) return;

  const key = mode === "chat" ? "manish-chat" : "manish-advanced-chat";
  const raw = storage.getItem(key) ||
    (mode === "advanced" ? sessionStorage.getItem(key) : null);

  if (!raw) {
    storage.setItem(marker, "empty");
    return;
  }

  const messages = JSON.parse(raw) as ChatMessage[];
  if (!Array.isArray(messages) || messages.length === 0) {
    storage.setItem(marker, "empty");
    return;
  }

  const now = Date.now();
  const firstMessage = messages.find((m) => m.role === "user")?.content ?? "";
  const title = firstMessage.trim().slice(0, 48) || "Old Chat";

  await saveConversation({
    id: `legacy-${mode}-conversation`,
    title,
    messages,
    createdAt: now,
    updatedAt: now,
    mode,
  });

  storage.setItem(marker, "done");
}
