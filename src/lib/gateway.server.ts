export const GATEWAY = "https://ai.gateway.lovable.dev/v1";
export const IMAGE_MODEL = "openai/gpt-image-2.5-sunburst";
export function gatewayFail(status: number, text: string) {
  let msg = "Image service error. Please try again.";
  try { const j = JSON.parse(text); msg = j.error?.message || j.message || msg; } catch {}
  if (status === 429) msg = "Too many requests right now — please wait a minute and retry.";
  if (status === 402) msg = "Free AI image allowance used up for this month. " + msg;
  return Response.json({ error: msg }, { status });
}
