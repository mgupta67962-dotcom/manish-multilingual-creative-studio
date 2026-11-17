// Curated OpenRouter video models with price formulas taken from GET /api/v1/videos/models pricing_skus.
// Only models also present in the live model list are offered.
export type VideoModel = {
  id: string; name: string; durations: number[]; resolutions: string[]; aspects: string[]; firstFrame: boolean;
};
export const CURATED: { id: string; label: string }[] = [
  { id: "x-ai/grok-imagine-video-1.5-lite", label: "Grok Imagine Video 1.5 Lite (budget)" },
  { id: "google/gemini-omni-1.2-flash", label: "Gemini Omni 1.2 Flash (quality, with audio)" },
];
// Returns estimated USD, or null when the price for that setting is unknown.
export function estimateCost(m: { id: string; pricing: Record<string, string> }, duration: number, resolution: string, withImage: boolean): number | null {
  const p = m.pricing; const r = resolution.toLowerCase();
  const cents = p[`cents_per_video_output_second_${r}`];
  if (cents) return (+cents * duration + (withImage ? +(p['cents_per_image_input'] ?? 0) : 0)) / 100;
  const sec = p[`duration_seconds_with_audio_${r}`] ?? (r === "1080p" ? p['duration_seconds_with_audio'] : undefined);
  if (sec) return +sec * duration;
  return null;
}
