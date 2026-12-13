import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "@tanstack/react-router";
import { Menu, Plus, MessageSquare, Pencil, Trash2, X } from "lucide-react";
import {
  listConversations,
  renameConversation,
  deleteConversation,
  type Conversation,
} from "@/lib/chat-history";

type Props = {
  mode: "chat" | "advanced";
  activeId: string;
  onSelect: (conversation: Conversation) => void;
  onNewChat: () => void;
};

export function ChatHistorySidebar({
  mode,
  activeId,
  onSelect,
  onNewChat,
}: Props) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [chats, setChats] = useState<Conversation[]>([]);
  const [search, setSearch] = useState("");

  async function refresh() {
    try {
      setChats(await listConversations());
    } catch {
      console.error("Could not load chat history");
    }
  }

  useEffect(() => {
    void refresh();
  }, [activeId]);

  async function openChat(chat: Conversation) {
    setOpen(false);
    if (chat.mode === mode) {
      onSelect(chat);
      return;
    }
    sessionStorage.setItem("manish-ai-open-chat-id", chat.id);
    await navigate({ to: chat.mode === "chat" ? "/chat" : "/advanced-chat" });
  }

  async function renameChat(chat: Conversation) {
    const name = window.prompt("Enter chat name:", chat.title);
    if (name === null || !name.trim()) return;
    await renameConversation(chat.id, name.trim());
    await refresh();
  }

  async function removeChat(chat: Conversation) {
    if (!window.confirm(`Delete "${chat.title}"?`)) return;
    await deleteConversation(chat.id);
    await refresh();
    if (chat.id === activeId) onNewChat();
  }

  const filtered = chats.filter((chat) =>
    chat.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); void refresh(); }}
        className="inline-flex size-9 items-center justify-center rounded-xl border border-border bg-secondary/60 hover:bg-secondary"
        aria-label="Open chat history"
      >
        <Menu className="size-5" />
      </button>

      {open && createPortal((
        <div className="fixed inset-0 z-[9999] flex h-[100dvh] w-screen overflow-hidden">
          <button
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setOpen(false)}
            aria-label="Close sidebar"
          />
          <aside className="relative z-10 flex h-full w-[min(88vw,340px)] shrink-0 flex-col overflow-hidden border-r border-white/10 bg-[#101019] p-4 text-white shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Chat History</h2>
              <button onClick={() => setOpen(false)} aria-label="Close">
                <X className="size-5" />
              </button>
            </div>

            <button
              onClick={() => { setOpen(false); onNewChat(); }}
              className="mb-3 flex items-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
            >
              <Plus className="size-4" /> New Chat
            </button>

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations..."
              className="mb-3 w-full rounded-xl border border-border bg-secondary/50 px-3 py-2 text-sm outline-none"
            />

            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              All Chats · {filtered.length}
            </div>

            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
              {filtered.map((chat) => (
                <div
                  key={chat.id}
                  className={`flex items-center gap-2 rounded-xl border p-2 ${
                    activeId === chat.id
                      ? "border-primary bg-primary/10"
                      : "border-border bg-card"
                  }`}
                >
                  <button
                    onClick={() => void openChat(chat)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="flex items-center gap-2 truncate text-sm font-medium">
                      <MessageSquare className="size-4 shrink-0" />
                      {chat.title}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {chat.mode === "advanced" ? "Advanced Chat" : "AI Chat"} · {new Date(chat.updatedAt).toLocaleDateString()}
                    </span>
                  </button>
                  <button onClick={() => void renameChat(chat)} aria-label="Rename chat" className="rounded-lg p-2 hover:bg-secondary">
                    <Pencil className="size-4" />
                  </button>
                  <button onClick={() => void removeChat(chat)} aria-label="Delete chat" className="rounded-lg p-2 text-destructive hover:bg-destructive/10">
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
              {filtered.length === 0 && (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No conversations found.
                </p>
              )}
            </div>
          </aside>
        </div>
      ), document.body)}
    </>
  );
}
