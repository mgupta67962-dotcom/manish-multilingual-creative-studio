import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Bot, Copy, ExternalLink, ImagePlus, ScrollText, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PageTitle } from "@/components/Shell";
import { ChatHistorySidebar } from "@/components/ChatHistorySidebar";
import { apiError } from "@/lib/ai-client";
import type { ChatMessage } from "@/lib/chat";
import { createConversationId, getConversation, listConversations, migrateLegacyConversation, saveConversation, type Conversation } from "@/lib/chat-history";
import { loadImage } from "@/lib/image-utils";
import { pageHead } from "@/lib/utils";

export const Route = createFileRoute("/chat")({
  head: () => pageHead("AI Chat", "Chat with MANISH X AI in Hindi, English or Hinglish, upload photos, and create Flow scene prompts."),
  component: Chat,
});

const KEY = "manish-chat";

function readDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Could not read this photo."));
    reader.readAsDataURL(blob);
  });
}

async function prepareChatPhoto(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Choose a JPEG, PNG or WebP photo.");
  if (file.size > 10 * 1024 * 1024) throw new Error("Choose a photo smaller than 10 MB.");
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.82, 0.7, 0.58]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= 900_000) return readDataUrl(blob);
    }
    throw new Error("This photo is too detailed to send. Try a smaller image.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Chat() {
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [activeConversationId, setActiveConversationId] = useState("");
  const [historyReady, setHistoryReady] = useState(false);
  const [input, setInput] = useState("");
  const [photo, setPhoto] = useState("");
  const [flowMode, setFlowMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await migrateLegacyConversation("chat");
        const conversations = await listConversations();
        const pendingId = sessionStorage.getItem("manish-ai-open-chat-id");
        const pending = pendingId ? await getConversation(pendingId) : undefined;
        const existing = pending?.mode === "chat" ? pending : conversations.find((item) => item.mode === "chat");
        if (pending?.mode === "chat") sessionStorage.removeItem("manish-ai-open-chat-id");
        if (cancelled) return;
        if (existing) {
          setActiveConversationId(existing.id);
          setMsgs(existing.messages);
        } else {
          setActiveConversationId(createConversationId());
        }
      } catch {
        if (!cancelled) toast.error("Chat history could not be loaded.");
        if (!cancelled) setActiveConversationId(createConversationId());
      } finally {
        if (!cancelled) setHistoryReady(true);
      }
    })();
    ta.current?.focus();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!historyReady || !activeConversationId || msgs.length === 0) return;
    const first = msgs.find((m) => m.role === "user")?.content ?? "";
    const now = Date.now();
    void saveConversation({
      id: activeConversationId,
      title: first.trim().slice(0, 48) || "New Chat",
      messages: msgs.map(({ image, ...message }) => message),
      createdAt: now,
      updatedAt: now,
      mode: "chat",
    }).catch(() => toast.error("Chat could not be saved."));
  }, [msgs, activeConversationId, historyReady]);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, loading]);

  function openSavedChat(conversation: Conversation) {
    if (loading || preparing) return;
    setActiveConversationId(conversation.id);
    setMsgs(conversation.messages);
    setInput("");
    setPhoto("");
    setError("");
  }

  async function startNewChat() {
    if (loading || preparing) return;
    if (historyReady && activeConversationId && msgs.length > 0) {
      const first = msgs.find((m) => m.role === "user")?.content ?? "";
      const now = Date.now();
      await saveConversation({
        id: activeConversationId,
        title: first.trim().slice(0, 48) || "New Chat",
        messages: msgs.map(({ image, ...message }) => message),
        createdAt: now,
        updatedAt: now,
        mode: "chat",
      });
    }
    setActiveConversationId(createConversationId());
    setMsgs([]);
    setInput("");
    setPhoto("");
    setError("");
  }

  async function choosePhoto(file?: File) {
    if (!file) return;
    setPreparing(true); setError("");
    try { setPhoto(await prepareChatPhoto(file)); }
    catch (e) { toast.error((e as Error).message); }
    finally { setPreparing(false); }
  }

  async function send() {
    const text = input.trim();
    if ((!text && !photo) || loading || preparing) return;
    const content = text || (flowMode ? "Create scene-by-scene video prompts using this photo as the visual reference." : "What is in this image?");
    const next: ChatMessage[] = [...msgs, { role: "user", content, ...(photo ? { image: photo } : {}) }];
    setMsgs(next); setInput(""); setPhoto(""); setLoading(true); setError("");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: next.slice(-20).map((m, i, arr) =>
            i === arr.length - 1 ? m : { ...m, image: undefined }
          ),
          mode: flowMode ? "flow" : "chat" }),
      });
      if (!res.ok) throw await apiError(res);
      const { content: reply } = await res.json();
      setMsgs([...next, { role: "assistant", content: reply }]);
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); ta.current?.focus(); }
  }

  return (
    <div className="flex h-[calc(100dvh-11rem)] flex-col md:h-[calc(100dvh-8rem)]">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <ChatHistorySidebar mode="chat" activeId={activeConversationId} onSelect={openSavedChat} onNewChat={startNewChat} />
          <PageTitle title="AI Chat" sub="Hindi, English ya Hinglish — photo bhejo ya Flow scenes banao." />
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-2">
          <Button variant="outline" size="sm" asChild><Link to="/flow-studio"><ExternalLink /> Flow editor</Link></Button>
          {msgs.length > 0 && <Button variant="ghost" size="sm" onClick={startNewChat}><Trash2 /> New</Button>}
        </div>
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto rounded-2xl glass p-4">
        {msgs.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{flowMode ? "Try: “A boy finds an old kite. He runs to the hilltop. The wind lifts it high.”" : "Try: “Mujhe ek healthy breakfast plan batao” or upload a photo."}</p>}
        {msgs.map((m, i) => m.role === "user" ? (
          <div key={i} className="ml-auto max-w-[85%] space-y-2 rounded-2xl rounded-br-sm bg-brand px-4 py-2.5 text-sm">
            {m.image && <img src={m.image} alt="Uploaded reference" className="max-h-64 rounded-lg object-contain" />}
            <div className="whitespace-pre-wrap">{m.content}</div>
          </div>
        ) : (
          <div key={i} className="flex gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary"><Bot className="size-4" /></span>
            <div className="min-w-0 flex-1">
              <div className="whitespace-pre-wrap text-sm leading-relaxed">{m.content}</div>
              <button className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground" onClick={() => { navigator.clipboard.writeText(m.content); toast.success("Copied"); }}><Copy className="size-3" /> Copy</button>
            </div>
          </div>
        ))}
        {loading && <div className="flex gap-1.5 pl-11">{[0, 1, 2].map((d) => <span key={d} className="size-2 animate-bounce rounded-full bg-primary" style={{ animationDelay: `${d * 150}ms` }} />)}</div>}
        {error && <p className="rounded-lg bg-destructive/15 px-3 py-2 text-sm text-destructive">{error}</p>}
        <div ref={end} />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant={flowMode ? "hero" : "outline"} onClick={() => { setFlowMode((v) => !v); ta.current?.focus(); }} aria-pressed={flowMode}><ScrollText /> Flow scene prompt</Button>
        {flowMode && <span className="text-xs text-muted-foreground">Story ya photo se copy-ready camera scenes.</span>}
      </div>
      {photo && (
        <div className="relative mt-3 w-fit rounded-xl border bg-secondary/40 p-2">
          <img src={photo} alt="Photo ready to upload" className="h-24 max-w-40 rounded-lg object-cover" />
          <Button type="button" size="icon" variant="secondary" className="absolute -right-2 -top-2 size-7" onClick={() => setPhoto("")} aria-label="Remove photo"><X /></Button>
        </div>
      )}
      {preparing && <p className="mt-2 text-xs text-muted-foreground">Preparing photo…</p>}
      <form className="mt-3 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { choosePhoto(e.target.files?.[0]); e.currentTarget.value = ""; }} />
        <Button type="button" variant="outline" size="icon" className="size-12 shrink-0" disabled={loading || preparing} onClick={() => fileInput.current?.click()} aria-label="Upload photo"><ImagePlus /></Button>
        <Textarea ref={ta} value={input} onChange={(e) => setInput(e.target.value)} rows={1} maxLength={12_000} placeholder={flowMode ? "Describe your story, scene by scene…" : "Message MANISH X AI or add a photo…"} className="min-h-12 resize-none"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <Button type="submit" variant="hero" size="icon" className="size-12 shrink-0" disabled={loading || preparing || (!input.trim() && !photo)} aria-label="Send"><Send /></Button>
      </form>
      <p className="mt-2 text-center text-[11px] text-muted-foreground">Free models · photo understanding when available · history kept only for this tab</p>
    </div>
  );
}
