import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Bot, Camera, Copy, ExternalLink, ImagePlus, ScrollText, Send, Trash2, X, SwitchCamera } from "lucide-react";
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
  const [photos, setPhotos] = useState<string[]>([]);
  const [viewer, setViewer] = useState<{ images: string[]; index: number } | null>(null);
  const [cropIndex, setCropIndex] = useState<number | null>(null);
  const [cropScale, setCropScale] = useState(1);
  const [cropX, setCropX] = useState(50);
  const [cropY, setCropY] = useState(50);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const touchStart = useRef<{ distance: number; zoom: number } | null>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const [flowMode, setFlowMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<"environment" | "user">("environment");
  const [cameraZoom, setCameraZoom] = useState(1);
  const [cameraMaxZoom, setCameraMaxZoom] = useState(1);
  const [cameraFlash, setCameraFlash] = useState(false);
  const [cameraFlashSupported, setCameraFlashSupported] = useState(false);
  const [cameraResolution, setCameraResolution] = useState("high");
  const [cameraFocusSupported, setCameraFocusSupported] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (cameraOn && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraOn]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  async function startCamera(facing: "environment" | "user" = cameraFacing) {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        toast.error("Camera is not available in this browser.");
        return;
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setCameraOn(false);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraFacing(facing);
      setCameraOn(true);
    } catch {
      toast.error("Camera permission denied or camera unavailable.");
    }
  }

  function closeCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraOn(false);
  }

  function switchCamera() {
    void startCamera(cameraFacing === "environment" ? "user" : "environment");
  }

  function captureCamera() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      toast.error("Camera is still starting. Try again.");
      return;
    }
    if (photos.length >= 10) {
      toast.error("Maximum 10 photos allowed.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      toast.error("Could not capture photo.");
      return;
    }
    context.drawImage(video, 0, 0);
    canvas.toBlob(async (blob) => {
      if (!blob) {
        toast.error("Could not capture photo.");
        return;
      }
      try {
        const file = new File([blob], "camera-photo.jpg", { type: "image/jpeg" });
        const prepared = await prepareChatPhoto(file);
        setPhotos((current) => current.length < 10 ? [...current, prepared] : current);
        toast.success("Photo added.");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not prepare photo.");
      }
    }, "image/jpeg", 0.9);
  }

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
    setPhotos([]);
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
    setPhotos([]);
    setError("");
  }

  async function choosePhotos(files?: FileList | File[]) {
    if (!files?.length) return;

    setPreparing(true);
    setError("");

    try {
      const prepared: string[] = [];

      for (const file of Array.from(files)) {
        if (photos.length + prepared.length >= 10) {
          toast.error("Maximum 10 photos can be added.");
          break;
        }
        prepared.push(await prepareChatPhoto(file));
      }

      setPhotos((current) => {
        const remaining = 10 - current.length;
        return [...current, ...prepared.slice(0, remaining)];
      });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setPreparing(false);
    }
  }

  async function applyPhotoCrop() {
    if (cropIndex === null || !photos[cropIndex]) return;
    try {
      const img = await loadImage(photos[cropIndex]);
      const size = Math.min(img.naturalWidth, img.naturalHeight) / cropScale;
      const maxX = img.naturalWidth - size;
      const maxY = img.naturalHeight - size;
      const sx = maxX * cropX / 100;
      const sy = maxY * cropY / 100;
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 1024;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Crop editor unavailable.");
      ctx.drawImage(img, sx, sy, size, size, 0, 0, 1024, 1024);
      const blob = await new Promise<Blob | null>(
        resolve => canvas.toBlob(resolve, "image/jpeg", 0.88)
      );
      if (!blob) throw new Error("Could not crop photo.");
      const result = await readDataUrl(blob);
      setPhotos(current => current.map((photo, i) => i === cropIndex ? result : photo));
      setCropIndex(null);
      toast.success("Crop applied.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Crop failed.");
    }
  }

  async function send() {
    const text = input.trim();
    if ((!text && photos.length === 0) || loading || preparing) return;

    const content = text || (
      flowMode
        ? "Create scene-by-scene video prompts using these photos as visual references."
        : "What is in these images?"
    );

    const next: ChatMessage[] = [
      ...msgs,
      { role: "user", content, ...(photos.length ? { images: [...photos] } : {}) },
    ];

    setMsgs(next);
    setInput("");
    setPhotos([]);
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: next.slice(-20).map((m, i, arr) =>
            i === arr.length - 1
              ? m
              : { ...m, image: undefined, images: undefined }
          ),
          mode: flowMode ? "flow" : "chat",
        }),
      });

      if (!res.ok) throw await apiError(res);
      const { content: reply } = await res.json();
      setMsgs([...next, { role: "assistant", content: reply }]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
      ta.current?.focus();
    }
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
      {cropIndex !== null && photos[cropIndex] && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/95 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-white/20 bg-background p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Crop photo</h2>
              <Button type="button" variant="ghost" size="icon"
                onClick={() => setCropIndex(null)}><X /></Button>
            </div>
            <div className="mx-auto aspect-square w-full max-w-[300px] overflow-hidden rounded-xl bg-black">
              <img src={photos[cropIndex]} alt="Crop preview"
                className="h-full w-full object-cover"
                style={{
                  transform: `scale(${cropScale})`,
                  objectPosition: `${cropX}% ${cropY}%`
                }} />
            </div>
            <div className="space-y-2">
              <label className="block text-sm">Zoom: {cropScale.toFixed(1)}x</label>
              <input type="range" min="1" max="3" step="0.1"
                value={cropScale}
                onChange={e => setCropScale(Number(e.target.value))}
                className="w-full" />
              <label className="block text-sm">Horizontal position</label>
              <input type="range" min="0" max="100" value={cropX}
                onChange={e => setCropX(Number(e.target.value))}
                className="w-full" />
              <label className="block text-sm">Vertical position</label>
              <input type="range" min="0" max="100" value={cropY}
                onChange={e => setCropY(Number(e.target.value))}
                className="w-full" />
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1"
                onClick={() => setCropIndex(null)}>Cancel</Button>
              <Button type="button" className="flex-1"
                onClick={() => void applyPhotoCrop()}>Apply crop</Button>
            </div>
          </div>
        </div>
      )}
      {viewer && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95" onClick={() => setViewer(null)} onTouchMove={(e) => { if (e.touches.length === 2 && touchStart.current) { const a=e.touches.item(0), b=e.touches.item(1); if(!a || !b) return; const d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY); setZoom(Math.max(1,Math.min(5,touchStart.current.zoom*d/touchStart.current.distance))); } }} onTouchStart={(e) => { if(e.touches.length===2) { const a=e.touches.item(0), b=e.touches.item(1); if(a && b) touchStart.current={distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),zoom}; } }} onDoubleClick={(e) => {e.stopPropagation();setZoom(z=>z===1?2.5:1);setPan({x:0,y:0});}}>
        <button className="absolute right-4 top-4 z-10 rounded-full bg-white/20 px-4 py-2 text-white" onClick={() => setViewer(null)}>✕ Close</button>
        <button className="absolute bottom-6 left-4 z-10 rounded bg-white/20 px-4 py-2 text-white" onClick={(e) => {e.stopPropagation();setZoom(z=>Math.max(1,z-0.5));}}>−</button>
        <button className="absolute bottom-6 left-20 z-10 rounded bg-white/20 px-4 py-2 text-white" onClick={(e) => {e.stopPropagation();setZoom(1);setPan({x:0,y:0});}}>Reset</button>
        <button className="absolute bottom-6 right-4 z-10 rounded bg-white/20 px-4 py-2 text-white" onClick={(e) => {e.stopPropagation();setZoom(z=>Math.min(5,z+0.5));}}>+</button>
        {viewer.images.length>1 && <><button className="absolute left-3 z-10 text-3xl text-white" onClick={(e)=>{e.stopPropagation();setViewer(v=>v?{...v,index:(v.index-1+v.images.length)%v.images.length}:v);setZoom(1);}}>‹</button><button className="absolute right-3 z-10 text-3xl text-white" onClick={(e)=>{e.stopPropagation();setViewer(v=>v?{...v,index:(v.index+1)%v.images.length}:v);setZoom(1);}}>›</button></>}
        <img src={viewer.images[viewer.index]} draggable={false} onClick={e=>e.stopPropagation()} onWheel={e=>{e.preventDefault();setZoom(z=>Math.max(1,Math.min(5,z+(e.deltaY<0?0.2:-0.2))));}} onTouchStart={e=>{if(e.touches.length===1) { const t=e.touches.item(0); if(t) dragStart.current={x:t.clientX-pan.x,y:t.clientY-pan.y}; }}} onTouchMove={e=>{if(e.touches.length===1 && zoom>1 && dragStart.current){const t=e.touches.item(0); if(t) setPan({x:t.clientX-dragStart.current.x,y:t.clientY-dragStart.current.y});}}} onTouchEnd={()=>{dragStart.current=null;}} style={{transform:`translate(${pan.x}px,${pan.y}px) scale(${zoom})`,maxWidth:"92vw",maxHeight:"85vh",objectFit:"contain",touchAction:"none"}} className="select-none"/>
      </div>}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto rounded-2xl glass p-4">
        {msgs.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{flowMode ? "Try: “A boy finds an old kite. He runs to the hilltop. The wind lifts it high.”" : "Try: “Mujhe ek healthy breakfast plan batao” or upload a photo."}</p>}
        {msgs.map((m, i) => m.role === "user" ? (
          <div key={i} className="ml-auto max-w-[85%] space-y-2 rounded-2xl rounded-br-sm bg-brand px-4 py-2.5 text-sm">
            {(m.images?.length ? m.images : m.image ? [m.image] : []).map((src, imageIndex) => (
              <img key={imageIndex} src={src} alt={`Uploaded reference ${imageIndex + 1}`} onClick={() => { setViewer({ images: m.images?.length ? m.images : m.image ? [m.image] : [], index: imageIndex }); setZoom(1); setPan({x:0,y:0}); }} className="inline-block mr-2 max-h-64 max-w-full rounded-lg object-contain cursor-zoom-in" />
            ))}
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
      {cameraOn && (
        <div className="mt-3 space-y-3 rounded-xl border bg-secondary/30 p-3">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="max-h-72 w-full rounded-xl object-cover"
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="hero" onClick={captureCamera}>
              <Camera className="mr-1 size-4" /> Capture photo
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={switchCamera}>
              <SwitchCamera className="mr-1 size-4" />
              {cameraFacing === "environment" ? "Front camera" : "Back camera"}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={closeCamera}>
              <X className="mr-1 size-4" /> Close
            </Button>
          </div>
        </div>
      )}
      {photos.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-3 rounded-xl border bg-secondary/30 p-3">
          {photos.map((src, index) => (
            <div key={index} className="relative w-24 shrink-0 space-y-1">
              <button type="button" className="block w-full" onClick={() => {
                setViewer({ images: photos, index });
                setZoom(1);
                setPan({x:0,y:0});
              }}>
                <img src={src} alt={`Photo ${index + 1}`}
                  className="h-24 w-24 rounded-lg border object-cover" />
              </button>
              <div className="flex gap-1">
                <Button type="button" size="sm" variant="outline"
                  className="h-7 flex-1 px-1 text-xs"
                  onClick={() => {
                    setCropIndex(index);
                    setCropScale(1);
                    setCropX(50);
                    setCropY(50);
                  }}>Crop</Button>
                <Button type="button" size="icon" variant="secondary"
                  className="size-7"
                  onClick={() => setPhotos(current => current.filter((_, i) => i !== index))}
                  aria-label={`Remove photo ${index + 1}`}>
                  <X className="size-4" />
                </Button>
              </div>
            </div>
          ))}
          <span className="self-end text-xs text-muted-foreground">
            {photos.length}/10 photos
          </span>
        </div>
      )}
      {preparing && <p className="mt-2 text-xs text-muted-foreground">Preparing photo…</p>}
      <form className="mt-3 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input ref={fileInput} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void choosePhotos(e.target.files ?? undefined); e.currentTarget.value = ""; }} />
        <Button type="button" variant="outline" size="icon" className="size-12 shrink-0" disabled={loading || preparing} onClick={() => fileInput.current?.click()} aria-label="Upload photo"><ImagePlus /></Button>
            <Button type="button" variant="outline" size="icon" className="size-12 shrink-0" disabled={loading || preparing || photos.length >= 10} onClick={() => cameraOn ? closeCamera() : void startCamera()} aria-label="Open camera"><Camera /></Button>
        <Textarea ref={ta} value={input} onChange={(e) => setInput(e.target.value)} rows={1} maxLength={12_000} placeholder={flowMode ? "Describe your story, scene by scene…" : "Message MANISH X AI or add a photo…"} className="min-h-12 resize-none"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <Button type="submit" variant="hero" size="icon" className="size-12 shrink-0" disabled={loading || preparing || (!input.trim() && photos.length === 0)} aria-label="Send"><Send /></Button>
      </form>
      <p className="mt-2 text-center text-[11px] text-muted-foreground">Free models · photo understanding when available · history kept only for this tab</p>
    </div>
  );
}
