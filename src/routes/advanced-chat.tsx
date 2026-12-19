import { createFileRoute } from "@tanstack/react-router";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { memo, useEffect, useRef, useState } from "react";
import {
  Bot, Camera, Copy, ImagePlus, MessageSquare, Mic, MicOff, MonitorUp, Plus,
  Send, Sparkles, Trash2, Video, Volume2, VolumeX, X
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ChatHistorySidebar } from "@/components/ChatHistorySidebar";
import { Textarea } from "@/components/ui/textarea";
import { apiError } from "@/lib/ai-client";
import type { ChatMessage } from "@/lib/chat";
import { createConversationId, getConversation, listConversations, migrateLegacyConversation, saveConversation, type Conversation } from "@/lib/chat-history";
import { loadImage } from "@/lib/image-utils";
import { pageHead } from "@/lib/utils";

export const Route = createFileRoute("/advanced-chat")({
  head: () => pageHead("Advanced AI Chat", "Multimodal AI chat with image, voice and camera tools."),
  component: AdvancedChat,
});

const KEY = "manish-advanced-chat";


function prepareMathMarkdown(content: string): string {
  return content.split("\\n").map((line) => {
    const t = line.trim();
    if (
      t &&
      !t.includes("$") &&
      !/^(#{1,6}\\s|[-*]\\s|>)/.test(t) &&
      /\\\\(?:frac|sqrt|pm|times|cdot|div|left|right|begin|end)/.test(t)
    ) {
      return `$$${t}$$`;
    }
    return line;
  }).join("\\n");
}

function readDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Could not read this photo."));
    reader.readAsDataURL(blob);
  });
}

async function preparePhoto(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("Choose a JPEG, PNG or WebP photo.");
  if (file.size > 10 * 1024 * 1024)
    throw new Error("Choose a photo smaller than 10 MB.");

  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);

    for (const quality of [0.82, 0.7, 0.58]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality)
      );
      if (blob && blob.size <= 900_000) return readDataUrl(blob);
    }
    throw new Error("Photo is too detailed. Try a smaller image.");
  } finally {
    URL.revokeObjectURL(url);
  }
}


function getResponseStatus(content: string) {
  const match = content.match(/^\s*\[(Perfect|Done|Fixed|Ready|Saved|Completed|Updated|Created|Working|Thinking|Failed|Error)\]\s*/i);
  if (!match) return null;

  const label = match[1] ?? "";
  const className = /^(Perfect|Done|Fixed|Ready|Saved|Completed)$/i.test(label)
    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
    : /^(Updated|Created)$/i.test(label)
    ? "border-sky-500/30 bg-sky-500/10 text-sky-400"
    : /^(Working|Thinking)$/i.test(label)
    ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
    : "border-destructive/30 bg-destructive/10 text-destructive";

  return { label, className, content: content.replace(match[0], "") };
}


type QuizQuestion = { question: string; options: string[]; answer: number; explanation?: string };
type QuizData = { title?: string; questions: QuizQuestion[] };

function InteractiveQuiz({ quiz }: { quiz: QuizData }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const score = quiz.questions.filter((q, i) => answers[i] === q.answer).length;
  return (
    <div className="my-4 space-y-4 rounded-xl border border-primary/30 bg-primary/5 p-4">
      <h3 className="text-base font-bold">{quiz.title || "Practice Quiz"}</h3>
      {quiz.questions.map((q, i) => (
        <div key={i} className="space-y-2">
          <p className="font-semibold">{i + 1}. {q.question}</p>
          {q.options.map((option, j) => (
            <button key={j} disabled={submitted} onClick={() => setAnswers(a => ({ ...a, [i]: j }))} className={`block w-full rounded-lg border p-3 text-left text-sm ${answers[i] === j ? "border-primary bg-primary/10" : "border-border"} ${submitted && j === q.answer ? "border-emerald-500 bg-emerald-500/10" : ""}`}>
              {String.fromCharCode(65 + j)}. {option}
            </button>
          ))}
          {submitted && <p className="text-sm text-muted-foreground">{answers[i] === q.answer ? "Correct!" : "Correct answer: " + q.options[q.answer]} {q.explanation || ""}</p>}
        </div>
      ))}
      {submitted ? <p className="font-bold">Score: {score}/{quiz.questions.length}</p> : <button onClick={() => setSubmitted(true)} disabled={Object.keys(answers).length !== quiz.questions.length} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-40">Submit Answers</button>}
      {submitted && <button onClick={() => { setAnswers({}); setSubmitted(false); }} className="rounded-lg border px-4 py-2 text-sm">Try Again</button>}
    </div>
  );
}

const MemoizedAssistantContent = memo(function AssistantContent({ content }: { content: string }) {
  const status = getResponseStatus(content);
  const rawContent = status?.content ?? content;
  const quizMatch = rawContent.match(/```quiz\s*([\s\S]*?)```/i);
  let quiz: QuizData | null = null;
  if (quizMatch?.[1]) {
    try {
      const parsed = JSON.parse(quizMatch[1]);
      if (Array.isArray(parsed.questions) && parsed.questions.every((q: QuizQuestion) => typeof q.question === "string" && Array.isArray(q.options) && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length)) quiz = parsed as QuizData;
    } catch {}
  }
  const displayContent = quiz && quizMatch ? rawContent.replace(quizMatch[0], "").trim() : rawContent;

  return (
    <>
      {status && (
        <div className="mb-2">
          <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium ${status.className}`}>
            {status.label}
          </span>
        </div>
      )}
      <div className="math-content text-sm leading-relaxed [&_.katex-display]:overflow-x-auto [&_.katex-display]:py-1">
        <ReactMarkdown
          remarkPlugins={[remarkGfm, remarkMath]}
          rehypePlugins={[rehypeKatex]}
          components={{
            h1: ({children}) => <h1 className="mb-4 mt-5 text-2xl font-bold tracking-tight text-foreground">{children}</h1>,
            h2: ({children}) => <h2 className="mb-3 mt-5 border-b border-border/50 pb-2 text-xl font-bold text-foreground">{children}</h2>,
            h3: ({children}) => <h3 className="mb-2 mt-4 text-lg font-semibold text-primary">{children}</h3>,
            p: ({children}) => <p className="mb-3 leading-7 text-foreground/90 last:mb-0">{children}</p>,
            strong: ({children}) => <strong className="font-bold text-foreground">{children}</strong>,
            ul: ({children}) => <ul className="my-3 ml-5 list-disc space-y-2 marker:text-primary">{children}</ul>,
            ol: ({children}) => <ol className="my-3 ml-5 list-decimal space-y-2 marker:font-semibold marker:text-primary">{children}</ol>,
            li: ({children}) => <li className="pl-1 leading-7">{children}</li>,
            blockquote: ({children}) => <blockquote className="my-4 rounded-r-xl border-l-4 border-primary bg-primary/5 px-4 py-3 text-foreground/80">{children}</blockquote>,
            table: ({children}) => <div className="my-4 overflow-x-auto rounded-xl border border-border/60"><table className="w-full border-collapse text-left text-sm">{children}</table></div>,
            thead: ({children}) => <thead className="bg-primary/10 text-foreground">{children}</thead>,
            th: ({children}) => <th className="border-b border-border/60 px-3 py-3 font-semibold">{children}</th>,
            td: ({children}) => <td className="border-b border-border/40 px-3 py-3 align-top">{children}</td>,
            hr: () => <hr className="my-5 border-border/60" />,
            a: ({children, href}) => <a href={href} target="_blank" rel="noreferrer" className="font-medium text-primary underline underline-offset-4">{children}</a>,
            img: ({src, alt}) => <img src={src} alt={alt || "AI generated image"} loading="lazy" className="my-4 max-h-[420px] w-full rounded-xl border border-border/50 object-contain" />,
            pre: ({children}) => <pre className="my-4 overflow-x-auto rounded-xl border border-border/60 bg-black/40 p-4 text-xs leading-6">{children}</pre>,
            code: ({children, className}) => <code className={`${className || ""} rounded bg-muted/60 px-1.5 py-0.5 text-[0.9em]`}>{children}</code>,
          }}
        >
          {prepareMathMarkdown(displayContent)}
        </ReactMarkdown>
        {quiz && <InteractiveQuiz quiz={quiz} />}
      </div>
    </>
  );
});

function AdvancedChat() {
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [historyReady, setHistoryReady] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState("");
  const [input, setInput] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [viewerPhoto, setViewerPhoto] = useState("");
  const [cropIndex, setCropIndex] = useState<number | null>(null);
  const [cropRatio, setCropRatio] = useState("free");
  const [cropRotation, setCropRotation] = useState(0);
  const [cropBox, setCropBox] = useState({ x: 10, y: 10, w: 80, h: 80 });

  const [loading, setLoading] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [listening, setListening] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<"environment" | "user">("environment");
  const [speaking, setSpeaking] = useState(false);
  const [voicePreset, setVoicePreset] = useState("hi-1");
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voiceSpeed, setVoiceSpeed] = useState(1);
  const [voiceMode, setVoiceMode] = useState(false);
  const [videoCallMode, setVideoCallMode] = useState(false);
  const [videoVoiceActive, setVideoVoiceActive] = useState(false);
  const [voiceSettingsOpen, setVoiceSettingsOpen] = useState(false);
  const [voiceLanguage, setVoiceLanguage] = useState<"auto" | "hi-IN" | "en-US">("auto");
  const [error, setError] = useState("");

  const end = useRef<HTMLDivElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<any>(null);
  const voiceModeRef = useRef(false);

  useEffect(() => {
    const savedVoice = localStorage.getItem("manish-ai-voice");
    if (savedVoice && ["hi-1", "hi-2", "hi-3", "hi-4", "en-us"].includes(savedVoice)) {
      setVoicePreset(savedVoice);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("manish-ai-voice", voicePreset);
  }, [voicePreset]);

  useEffect(() => {
    const savedLanguage = localStorage.getItem("manish-ai-voice-language");
    if (savedLanguage === "auto" || savedLanguage === "hi-IN" || savedLanguage === "en-US") {
      setVoiceLanguage(savedLanguage);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("manish-ai-voice-language", voiceLanguage);
  }, [voiceLanguage]);

  useEffect(() => {
    const enabled = localStorage.getItem("manish-ai-voice-enabled");
    const speed = Number(localStorage.getItem("manish-ai-voice-speed"));
    if (enabled !== null) setVoiceEnabled(enabled === "true");
    if ([0.75, 1, 1.25, 1.5].includes(speed)) setVoiceSpeed(speed);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await migrateLegacyConversation("advanced");
        const conversations = await listConversations();
        const pendingId = sessionStorage.getItem("manish-ai-open-chat-id");
        const pending = pendingId ? await getConversation(pendingId) : undefined;
        const existing = pending?.mode === "advanced" ? pending : conversations.find((item) => item.mode === "advanced");
        if (pending?.mode === "advanced") sessionStorage.removeItem("manish-ai-open-chat-id");
        if (cancelled) return;
        if (existing) {
          setActiveConversationId(existing.id);
          setMsgs(existing.messages);
        } else {
          setActiveConversationId(createConversationId());
        }
      } catch (e) {
        console.error("Could not load saved chats:", e);
        if (!cancelled) {
          setActiveConversationId(createConversationId());
          toast.error("Chat history could not be loaded.");
        }
      } finally {
        if (!cancelled) setHistoryReady(true);
      }
    })();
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
      mode: "advanced",
    }).catch(() => toast.error("Chat could not be saved."));
  }, [msgs, activeConversationId, historyReady]);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, loading]);

  useEffect(() => {
    if (cameraOn && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraOn]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      window.speechSynthesis?.cancel();
      recognitionRef.current?.stop?.();
    };
  }, []);

  async function choosePhotos(files?: FileList | File[]) {
    if (!files?.length) return;
    const selected = Array.from(files);
    const remaining = 10 - photos.length;
    if (remaining <= 0) {
      toast.error("Maximum 10 images allowed.");
      return;
    }
    if (selected.length > remaining) {
      toast.error(`Only ${remaining} more image(s) can be added.`);
    }
    setPreparing(true);
    setError("");
    try {
      const prepared: string[] = [];
      for (const file of selected.slice(0, remaining)) {
        prepared.push(await preparePhoto(file));
      }
      setPhotos(current => [...current, ...prepared].slice(0, 10));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setPreparing(false);
    }
  }

  async function send(voiceText?: string, fromVoiceMode = voiceMode) {
    const text = (voiceText ?? input).trim();
    if ((!text && photos.length === 0) || loading || preparing) return;

    const next: ChatMessage[] = [
      ...msgs,
      {
        role: "user",
        content: text || "Please analyze these images.",
        ...(photos.length ? { images: [...photos] } : {}),
      },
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
            i === arr.length - 1 ? m : { ...m, image: undefined }
          ),
          mode: "chat" }),
      });
      if (!res.ok) throw await apiError(res);
      const { content: reply } = await res.json();
      setMsgs([...next, { role: "assistant", content: reply }]);

      if (fromVoiceMode && voiceModeRef.current) {
        if (voiceEnabled) {
          speakReply(reply, () => {
            if (voiceModeRef.current) {
              window.setTimeout(() => startVoice(true), 600);
            }
          });
        } else {
          window.setTimeout(() => {
            if (voiceModeRef.current) startVoice(true);
          }, 600);
        }
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
      if (!fromVoiceMode) ta.current?.focus();
    }
  }

  function startVoice(forceVoiceMode = voiceMode) {
    const Speech = (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!Speech) {
      toast.error("Voice input is not supported in this browser.");
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const recognition = new Speech();
    let submitted = false;

    recognition.lang =
      voiceLanguage === "auto"
        ? (voicePreset === "en-us" ? "en-US" : "hi-IN")
        : voiceLanguage;
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onresult = (event: any) => {
      let finalTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        }
      }

      if (forceVoiceMode && voiceModeRef.current) {
        if (finalTranscript.trim() && !submitted) {
          submitted = true;
          recognition.stop();
          send(finalTranscript.trim(), true);
        }
      } else if (finalTranscript.trim()) {
        setInput((old) => (old ? old + " " : "") + finalTranscript);
      }
    };

    recognition.onerror = () => {
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
      if (forceVoiceMode && voiceModeRef.current && !submitted && !loading) {
        window.setTimeout(() => {
          if (voiceModeRef.current && !loading) startVoice(true);
        }, 700);
      }
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
      toast.error("Could not start microphone. Please try again.");
    }
  }

  function prepareSpeechText(content: string): string {
    return content
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/https?:\/\/\S+/gi, " ")
      .replace(/\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, " ")
      .replace(/\$\$?([\s\S]*?)\$\$?/g, "$1")
      .replace(/\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g, (_, a, b) => a || b)
      .replace(/\(([^()]*)\)\s*\^\{?2\}?/g, "$1 ka whole square")
      .replace(/\(([^()]*)\)\s*\^\{?3\}?/g, "$1 ka whole cube")
      .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "$1 divided by $2")
      .replace(/\\sqrt\{([^{}]+)\}/g, "square root of $1")
      .replace(/\\pm/g, " ")
      .replace(/\\times|\\cdot/g, " into ")
      .replace(/\\div/g, " divided by ")
      .replace(/\\left|\\right/g, "")
      .replace(/\^\{?2\}?/g, " square ")
      .replace(/\^\{?3\}?/g, " cube ")
      .replace(/\^(\w+)/g, " to the power $1 ")
      .replace(/²/g, " square ")
      .replace(/³/g, " cube ")
      .replace(/(\d)\s*\/\s*(\d)/g, "$1 divided by $2")
      .replace(/[=+−-]/g, " ")
      .replace(/[\\{}$%^#@&_|~`<>()\[\]/*]/g, " ")
      .replace(/[•●▪◦◆▶►]/g, " ")
      .replace(/\s+([.,!?;:])/g, "$1")
      .replace(/([.,!?;:]){2,}/g, "$1")
      .replace(/\s+/g, " ")
      .trim();
  }

  function speakReply(content: string, onDone?: () => void) {
    if (!voiceEnabled) {
      onDone?.();
      return;
    }

    if (!("speechSynthesis" in window)) {
      toast.error("Spoken replies are not supported in this browser.");
      onDone?.();
      return;
    }

    window.speechSynthesis.cancel();

    const hindiPresets = {
      "hi-1": { pitch: 1, rate: 1 },
      "hi-2": { pitch: 0.88, rate: 0.94 },
      "hi-3": { pitch: 1.12, rate: 1.04 },
      "hi-4": { pitch: 1.04, rate: 0.96 },
    };
    const isAmerican = voicePreset === "en-us";
    const locale = isAmerican ? "en-US" : "hi-IN";
    const availableVoices = window.speechSynthesis.getVoices();
    const matchingVoices = availableVoices.filter((v) =>
      v.lang.toLowerCase().startsWith(isAmerican ? "en-us" : "hi")
    );
    const presetIndex = Math.max(0, ["hi-1", "hi-2", "hi-3", "hi-4"].indexOf(voicePreset));
    const spokenContent = prepareSpeechText(content);

    if (!spokenContent) {
      onDone?.();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(spokenContent);
    utterance.lang = locale;
    if (matchingVoices.length) {
      utterance.voice = (isAmerican
        ? matchingVoices[0]
        : matchingVoices[presetIndex % matchingVoices.length]) ?? null;
    }
    const style = isAmerican ? { pitch: 1, rate: 1 } : hindiPresets[voicePreset as keyof typeof hindiPresets];
    utterance.pitch = style.pitch;
    utterance.rate = Math.min(style.rate * voiceSpeed, 0.90);
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => {
      setSpeaking(false);
      onDone?.();
    };
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  function enterVoiceMode() {
    voiceModeRef.current = true;
    setVoiceMode(true);
    startVoice(true);
  }

  function exitVoiceMode() {
    voiceModeRef.current = false;
    setVoiceMode(false);
    recognitionRef.current?.stop?.();
    window.speechSynthesis?.cancel();
    setListening(false);
    setSpeaking(false);
  }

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

  function switchCamera() {
    const next = cameraFacing === "environment" ? "user" : "environment";
    startCamera(next);
  }

  function captureCamera() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      toast.error("Camera is still starting. Try again.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        const capturedPhoto = await readDataUrl(blob);
        setPhotos(current => {
          if (current.length >= 10) {
            toast.error("Maximum 10 images allowed.");
            return current;
          }
          return [...current, capturedPhoto];
        });
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setCameraOn(false);
      } catch {
        toast.error("Could not capture photo.");
      }
    }, "image/jpeg", 0.85);
  }

  function closeCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraOn(false);
  }

  async function startScreenShare() {
    try {
      const getDisplayMedia = (navigator.mediaDevices as any)?.getDisplayMedia;
      if (!getDisplayMedia) {
        toast.error("Screen sharing is not supported in this browser.");
        return;
      }
      closeCamera();
      const stream = await getDisplayMedia.call(navigator.mediaDevices, { video: true, audio: false });
      streamRef.current = stream;
      setCameraOn(true);
      const track = stream.getVideoTracks()[0];
      if (track) track.onended = () => closeCamera();
    } catch {
      toast.error("Screen sharing was cancelled or is unavailable.");
    }
  }

  function toggleVideoVoice() {
    if (videoVoiceActive) {
      voiceModeRef.current = false;
      recognitionRef.current?.stop?.();
      window.speechSynthesis?.cancel();
      setListening(false);
      setSpeaking(false);
      setVideoVoiceActive(false);
      return;
    }

    voiceModeRef.current = true;
    setVideoVoiceActive(true);
    startVoice(true);
  }

  function closeVideoCallMode() {
    voiceModeRef.current = false;
    recognitionRef.current?.stop?.();
    window.speechSynthesis?.cancel();
    setListening(false);
    setSpeaking(false);
    setVideoVoiceActive(false);
    setVideoCallMode(false);
    closeCamera();
  }

  function openSavedChat(conversation: Conversation) {
    if (loading || preparing) return;
    setActiveConversationId(conversation.id);
    setMsgs(conversation.messages);
    setInput("");
    setPhotos([]);
    setError("");
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }

  async function newChat() {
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
        mode: "advanced",
      });
    }
    setActiveConversationId(createConversationId());
    setMsgs([]);
    setInput("");
    setPhotos([]);
    setError("");
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }

  return (
    <div className="relative flex h-[calc(100dvh-10rem)] min-h-[420px] flex-col overflow-hidden md:h-[calc(100dvh-7rem)]">
      <div className="pointer-events-none absolute -left-20 top-10 size-56 rounded-full bg-purple-600/20 blur-3xl animate-float" />
      <div className="pointer-events-none absolute -right-16 bottom-32 size-64 rounded-full bg-blue-500/20 blur-3xl animate-float" />

      <header className="relative z-10 mb-3 flex items-center justify-between gap-2 rounded-2xl glass p-3">
        <div className="flex min-w-0 items-center gap-3">
          <ChatHistorySidebar mode="advanced" activeId={activeConversationId} onSelect={openSavedChat} onNewChat={newChat} />
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand shadow-glow">
            <Sparkles className="size-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold">Advanced AI Chat</h1>
            <p className="text-xs text-muted-foreground">MANISH X AI · Multimodal assistant</p>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={newChat}>
          <Plus /> New
        </Button>
      </header>

      <main className="relative z-10 min-h-0 flex-1 space-y-4 overflow-y-auto rounded-2xl glass p-3 sm:p-5">
        {msgs.length === 0 && (
          <div className="flex min-h-full flex-col items-center justify-center px-3 py-8 text-center">
            <div className="relative mb-5 grid size-20 place-items-center rounded-3xl border border-primary/30 bg-brand/20 shadow-glow">
              <Bot className="size-10 text-primary" />
              <span className="absolute -right-1 -top-1 size-4 rounded-full bg-cyan-400 shadow-[0_0_18px_5px_rgba(34,211,238,0.5)] animate-pulse" />
              <span className="absolute -bottom-1 -left-1 size-3 rounded-full bg-purple-400 shadow-[0_0_18px_5px_rgba(192,132,252,0.5)] animate-pulse" />
            </div>
            <h2 className="text-2xl font-bold">How can I help?</h2>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">
              Ask anything, upload a photo, use your voice or capture a camera snapshot.
            </p>
            <div className="mt-6 grid w-full max-w-md grid-cols-2 gap-2 text-left">
              {[
                "Explain a difficult topic",
                "Understand this image",
                "Help me write something",
                "Give me creative ideas",
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => setInput(suggestion)}
                  className="rounded-xl border border-border/60 bg-background/40 p-3 text-xs transition hover:border-primary/50 hover:bg-primary/5"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {msgs.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="ml-auto max-w-[88%] space-y-2 rounded-2xl rounded-br-sm border border-primary/20 bg-brand/15 px-4 py-3 text-sm">
              {m.image && (
                <img src={m.image} alt="Uploaded reference" className="max-h-64 rounded-xl object-contain" />
              )}
              <div className="whitespace-pre-wrap">{m.content}</div>
            </div>
          ) : (
            <div key={i} className="flex gap-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-brand/20">
                <Bot className="size-5 text-primary" />
              </span>
              <div className="min-w-0 flex-1 w-full min-w-0 rounded-2xl rounded-tl-sm border border-border/50 bg-background/40 p-4">
                <MemoizedAssistantContent content={m.content} />
                <div className="mt-3 flex flex-wrap gap-3">
                  <button
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => {
                      navigator.clipboard.writeText(getResponseStatus(m.content)?.content ?? m.content);
                      toast.success("Copied");
                    }}
                  >
                    <Copy className="size-3" /> Copy
                  </button>
                  <button
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => speakReply(getResponseStatus(m.content)?.content ?? m.content)}
                  >
                    <Volume2 className="size-3" /> Read aloud
                  </button>
                </div>
              </div>
            </div>
          )
        )}

        {loading && (
          <div className="flex items-center gap-2 pl-12 text-xs text-muted-foreground">
            <span className="size-2 animate-pulse rounded-full bg-amber-400" />
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-medium text-amber-400">Thinking…</span>
            <span>MANISH X AI is thinking…</span>
          </div>
        )}
        {error && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
            <span className="rounded-full border border-destructive/30 bg-destructive/10 px-2 py-1 text-[11px] font-semibold">Error</span>
            <span>{error}</span>
          </div>
        )}
        <div ref={end} />
      </main>

      {cameraOn && !videoCallMode && (
        <div className="relative z-10 mt-2 rounded-2xl glass p-2">
          <video ref={videoRef} autoPlay muted playsInline className="max-h-52 w-full rounded-xl object-cover" />
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant="hero" onClick={captureCamera}><Camera /> Capture photo</Button>
            <Button size="sm" variant="outline" onClick={switchCamera}>
              {cameraFacing === "environment" ? "Front camera" : "Back camera"}
            </Button>
            <Button size="sm" variant="outline" onClick={closeCamera}><X /> Close</Button>
          </div>
        </div>
      )}

      {photos.length > 0 && (
        <div className="relative z-10 mt-2 flex max-w-full flex-wrap gap-2 rounded-xl glass p-2">
          {photos.map((photo, index) => (
            <div key={index} className="relative">
              <button type="button" onClick={() => setViewerPhoto(photo)} aria-label={`Zoom image ${index + 1}`}>
                <img src={photo} alt={`Photo ${index + 1}`} className="h-20 w-20 rounded-lg object-cover" />
              </button>
              <button type="button" onClick={() => setPhotos(current => current.filter((_, i) => i !== index))} className="absolute -right-2 -top-2 rounded-full bg-background p-1" aria-label={`Remove image ${index + 1}`}>
                <X className="size-4" />
              </button>
            </div>
          ))}
          <span className="self-end text-xs text-muted-foreground">{photos.length}/10 images</span>
        </div>
      )}

      {viewerPhoto && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/90 p-3" onClick={() => setViewerPhoto("")}>
          <button type="button" className="absolute right-4 top-4 rounded-full bg-background p-2" onClick={() => setViewerPhoto("")} aria-label="Close preview">
            <X className="size-5" />
          </button>
          <img src={viewerPhoto} alt="Image preview" className="max-h-[85dvh] max-w-full rounded-xl object-contain" onClick={e => e.stopPropagation()} />
        </div>
      )}

      {preparing && <p className="relative z-10 mt-2 text-xs text-muted-foreground">Preparing image…</p>}

      {videoCallMode && (
        <div className="fixed inset-0 z-[110] flex items-end bg-black/35" onClick={closeVideoCallMode}>
          <div
            className="relative z-10 w-full rounded-t-3xl border border-white/10 bg-[#10101f] px-5 pb-8 pt-5 text-white shadow-2xl animate-in slide-in-from-bottom duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/25" />
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-base font-semibold">MANISH X AI</p>
                <p className="text-xs text-white/50">
                  {speaking ? "Speaking..." : listening ? "Listening..." : cameraOn ? "Camera active" : "Choose a mode"}
                </p>
              </div>
              <Button type="button" size="icon" variant="ghost" className="text-white" onClick={closeVideoCallMode} aria-label="Close options">
                <X />
              </Button>
            </div>

            {cameraOn && (
              <video ref={videoRef} autoPlay muted playsInline className="mb-4 max-h-40 w-full rounded-2xl bg-black object-cover" />
            )}

            <div className="grid grid-cols-4 gap-2">
              <Button type="button" variant="outline" className="h-20 flex-col gap-2 rounded-2xl border-white/15 bg-white/5 text-white hover:bg-white/10" onClick={() => cameraOn ? closeCamera() : startCamera("user")}>
                <Camera className="size-5" />
                <span className="text-xs">Camera</span>
              </Button>
              <Button type="button" variant="outline" className="h-20 flex-col gap-2 rounded-2xl border-white/15 bg-white/5 text-white hover:bg-white/10" onClick={toggleVideoVoice}>
                {videoVoiceActive ? <MicOff className="size-5" /> : <Mic className="size-5" />}
                <span className="text-xs">{videoVoiceActive ? "Stop Voice" : "Voice"}</span>
              </Button>
              <Button type="button" variant="outline" className="h-20 flex-col gap-2 rounded-2xl border-white/15 bg-white/5 text-white hover:bg-white/10" onClick={startScreenShare}>
                <MonitorUp className="size-5" />
                <span className="text-xs">Share</span>
              </Button>
              <Button type="button" variant="outline" className="h-20 flex-col gap-2 rounded-2xl border-white/15 bg-white/5 text-white hover:bg-white/10" onClick={() => setVideoCallMode(false)}>
                <MessageSquare className="size-5" />
                <span className="text-xs">Chat</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {voiceMode && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-between overflow-y-auto bg-[#080817] px-5 py-7 text-white">
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -left-24 top-10 size-72 rounded-full bg-purple-700/30 blur-[100px]" />
            <div className="absolute -right-24 bottom-10 size-72 rounded-full bg-cyan-500/25 blur-[100px]" />
            <div className="absolute left-1/3 top-1/3 size-64 rounded-full bg-pink-600/15 blur-[110px]" />
          </div>

          <header className="relative z-10 flex w-full max-w-lg items-center justify-between">
            <div>
              <p className="text-lg font-bold tracking-wide">MANISH X AI</p>
              <p className="text-xs text-white/50">Voice conversation</p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="text-white hover:bg-white/10"
                onClick={() => setVoiceSettingsOpen((open) => !open)}
                aria-label="Voice settings"
              >
                <span className="text-xl">⚙</span>
              </Button>
              <Button type="button" size="icon" variant="ghost" className="text-white hover:bg-white/10" onClick={exitVoiceMode} aria-label="Close Voice Mode">
                <X />
              </Button>
            </div>
          </header>

          {voiceSettingsOpen && (
            <div className="absolute right-5 top-20 z-20 w-[min(22rem,calc(100vw-2.5rem))] rounded-2xl border border-white/15 bg-[#17172c] p-4 shadow-2xl">
              <div className="mb-3 flex items-center justify-between">
                <p className="font-semibold">Voice Settings</p>
                <button type="button" onClick={() => setVoiceSettingsOpen(false)} aria-label="Close settings" className="rounded-lg p-1 text-white/70 hover:bg-white/10">
                  <X className="size-4" />
                </button>
              </div>

              <label className="mb-1 block text-xs text-white/60">Voice selection</label>
              <select value={voicePreset} onChange={(e) => setVoicePreset(e.target.value)} className="mb-4 h-10 w-full rounded-xl border border-white/15 bg-[#080817] px-3 text-sm text-white">
                <option value="hi-1">Hindi Voice 1</option>
                <option value="hi-2">Hindi Voice 2</option>
                <option value="hi-3">Hindi Voice 3</option>
                <option value="hi-4">Hindi Voice 4</option>
                <option value="en-us">American English</option>
              </select>

              <label className="mb-1 block text-xs text-white/60">Language</label>
              <select value={voiceLanguage} onChange={(e) => setVoiceLanguage(e.target.value as "auto" | "hi-IN" | "en-US")} className="mb-4 h-10 w-full rounded-xl border border-white/15 bg-[#080817] px-3 text-sm text-white">
                <option value="auto">Auto-detect (voice preset fallback)</option>
                <option value="hi-IN">Hindi</option>
                <option value="en-US">English</option>
              </select>

              <label className="mb-1 block text-xs text-white/60">Audio Output</label>
              <select disabled className="h-10 w-full rounded-xl border border-white/15 bg-[#080817] px-3 text-sm text-white/70">
                <option>Speaker / device default</option>
              </select>
              <p className="mt-2 text-[11px] leading-relaxed text-white/45">
                Output device is controlled by your browser and phone. Switching Bluetooth or speaker devices may not be supported here.
              </p>
            </div>
          )}

          <div className="relative z-10 flex w-full flex-1 flex-col items-center justify-center py-8">
            <div className="relative mb-10 grid size-64 place-items-center">
              <div className={`absolute inset-0 rounded-full bg-gradient-to-br from-violet-500/40 via-cyan-400/30 to-pink-500/40 blur-2xl ${listening || speaking ? "animate-pulse" : ""}`} />
              <div className={`absolute inset-3 rounded-full border border-white/10 ${listening ? "animate-pulse" : ""}`} />
              <div className={`absolute inset-7 rounded-full bg-[conic-gradient(from_0deg,#8b5cf6,#06b6d4,#ec4899,#8b5cf6)] p-[3px] ${speaking ? "animate-spin" : listening ? "animate-pulse" : ""}`}>
                <div className="grid size-full place-items-center rounded-full bg-[#101025] shadow-[0_0_55px_rgba(139,92,246,0.5)]">
                  <div className={`size-24 rounded-full bg-gradient-to-br from-violet-400 via-blue-400 to-cyan-300 shadow-[0_0_45px_rgba(34,211,238,0.5)] ${speaking || listening ? "animate-pulse" : ""}`} />
                </div>
              </div>
            </div>

            <h2 className="text-xl font-semibold">
              {loading ? "Thinking..." : speaking ? "MANISH X AI is speaking" : listening ? "Listening..." : "Voice Mode"}
            </h2>
            <p className="mt-2 max-w-xs text-center text-sm text-white/55">
              {loading ? "Preparing your answer" : speaking ? "Listen to the response" : listening ? "Speak naturally. Your words will be sent automatically." : "Tap the microphone to start speaking."}
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <select value={voiceSpeed} onChange={(e) => {
                const speed = Number(e.target.value);
                setVoiceSpeed(speed);
                localStorage.setItem("manish-ai-voice-speed", String(speed));
              }} aria-label="Speaking speed" className="h-10 rounded-xl border border-white/15 bg-[#17172c] px-3 text-sm text-white">
                <option value="0.75">0.75x</option>
                <option value="1">1x</option>
                <option value="1.25">1.25x</option>
                <option value="1.5">1.5x</option>
              </select>
            </div>
          </div>

          <div className="relative z-10 flex w-full max-w-sm items-center justify-center gap-5 pb-5">
            <Button type="button" size="icon" variant="outline" className="size-14 rounded-full border-white/20 bg-white/10 text-white hover:bg-white/20" onClick={() => {
              const next = !voiceEnabled;
              setVoiceEnabled(next);
              localStorage.setItem("manish-ai-voice-enabled", String(next));
              if (!next) {
                window.speechSynthesis?.cancel();
                setSpeaking(false);
              }
            }} aria-label={voiceEnabled ? "Mute voice" : "Enable voice"}>
              {voiceEnabled ? <Volume2 /> : <VolumeX />}
            </Button>

            <Button type="button" size="icon" variant="hero" className="size-16 rounded-full" disabled={loading || speaking} onClick={() => {
              if (listening) {
                recognitionRef.current?.stop();
                setListening(false);
              } else {
                startVoice(true);
              }
            }} aria-label={listening ? "Stop microphone" : "Start microphone"}>
              {listening ? <MicOff /> : <Mic />}
            </Button>

            <Button type="button" size="icon" variant="destructive" className="size-14 rounded-full" onClick={exitVoiceMode} aria-label="End voice conversation">
              <X />
            </Button>
          </div>
        </div>
      )}

      <form
        className="relative z-10 mt-2 shrink-0 rounded-2xl border border-primary/20 bg-background/90 p-2 shadow-glow backdrop-blur-xl"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            void choosePhotos(e.currentTarget.files ?? undefined);
            e.currentTarget.value = "";
          }}
        />

        <Textarea
          ref={ta}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={2}
          maxLength={12000}
          placeholder="Message MANISH X AI…"
          className="min-h-12 max-h-32 resize-none border-0 bg-transparent focus-visible:ring-0"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />

        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            <Button type="button" size="icon" variant="ghost" disabled={loading || preparing} onClick={() => fileInput.current?.click()} aria-label="Upload image">
              <ImagePlus />
            </Button>
            <Button type="button" size="icon" variant="ghost" onClick={() => cameraOn ? closeCamera() : void startCamera()} aria-label="Camera">
              <Camera />
            </Button>
          </div>

          <div className="flex items-center gap-1">
            <Button type="button" size="icon" variant="ghost" disabled={loading || preparing} onClick={() => setVideoCallMode(true)} aria-label="Open Video Calling">
              <Video />
            </Button>
            <Button
              type={input.trim() || photos.length > 0 ? "submit" : "button"}
              variant="hero"
              size="icon"
              disabled={loading || preparing}
              onClick={() => {
                if (!input.trim() && photos.length === 0) enterVoiceMode();
              }}
              aria-label={input.trim() || photos.length > 0 ? "Send message" : "Open Voice Mode"}
            >
              {input.trim() || photos.length > 0 ? <Send /> : <Mic />}
            </Button>
          </div>
        </div>
      </form>

      <p className="relative z-10 mt-1 shrink-0 text-center text-[10px] text-muted-foreground">
        AI can make mistakes · Image and voice support depends on your browser and available models
      </p>
    </div>
  );
}
