export const OR = "https://openrouter.ai/api/v1";
export const videoKey = () => process.env["OPENROUTER_VIDEO_API_KEY"] || process.env["OPENROUTER_API_KEY"];
export async function orError(res: Response) {
  const t = await res.text();
  let msg = `Video service error (${res.status}).`;
  try { const j = JSON.parse(t); msg = j.error?.message || j.message || msg; } catch {}
  if (res.status === 402) msg = "Your OpenRouter account has insufficient credits for this video. Add credits at openrouter.ai and try again. " + msg;
  if (res.status === 429) msg = "OpenRouter rate limit reached — wait a minute and try again.";
  if (res.status === 401) msg = "The OpenRouter key is invalid or disabled.";
  return Response.json({ error: msg }, { status: res.status });
}
