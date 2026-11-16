import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Copy, Send, Trash2, Bot } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PageTitle } from "@/components/Shell";
import { apiError } from "@/lib/ai-client";
import { pageHead } from "@/lib/utils";

export const Route = createFileRoute("/chat")({
  head: () => pageHead("AI Chat", "Chat with MANISH AI in Hindi, English or Hinglish."),
  component: Chat,
});

type Msg = { role: "user" | "assistant"; content: string };
const KEY = "manish-chat";

function Chat() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { const s = sessionStorage.getItem(KEY); if (s) setMsgs(JSON.parse(s)); ta.current?.focus(); }, []);
  useEffect(() => { sessionStorage.setItem(KEY, JSON.stringify(msgs)); end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, loading]);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    const next = [...msgs, { role: "user" as const, content: text }];
    setMsgs(next); setInput(""); setLoading(true); setError("");
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next }) });
      if (!res.ok) throw await apiError(res);
      const { content } = await res.json();
      setMsgs([...next, { role: "assistant", content }]);
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); ta.current?.focus(); }
  }

  return (
    <div className="flex h-[calc(100vh-11rem)] flex-col md:h-[calc(100vh-8rem)]">
      <div className="flex items-start justify-between">
        <PageTitle title="AI Chat" sub="Hindi, English ya Hinglish — jaise chaho poochho." />
        {msgs.length > 0 && <Button variant="ghost" size="sm" onClick={() => setMsgs([])}><Trash2 /> New</Button>}
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto rounded-2xl glass p-4">
        {msgs.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Try: "Mujhe ek healthy breakfast plan batao"</p>}
        {msgs.map((m, i) => m.role === "user" ? (
          <div key={i} className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-brand px-4 py-2.5 text-sm">{m.content}</div>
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
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <Textarea ref={ta} value={input} onChange={(e) => setInput(e.target.value)} rows={1} placeholder="Message MANISH AI…" className="min-h-12 resize-none"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <Button type="submit" variant="hero" size="icon" className="size-12" disabled={loading || !input.trim()} aria-label="Send"><Send /></Button>
      </form>
      <p className="mt-2 text-center text-[11px] text-muted-foreground">Free models · rate limited · history kept only for this tab</p>
    </div>
  );
}
