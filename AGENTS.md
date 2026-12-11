<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Chat calls OpenRouter free models server-side (`/api/chat`, `OPENROUTER_API_KEY`); image gen/edit use Lovable AI Gateway server routes — keys never reach the browser.
- No auth by design; gallery lives in browser IndexedDB (`src/lib/gallery.ts`) — never claim cloud storage.
- Image-to-video, text animation and video editing render client-side (canvas + MediaRecorder); AI text-to-video and image-to-video use OpenRouter's /api/v1/videos job API via `/api/video*` server routes (`OPENROUTER_VIDEO_API_KEY`); every paid job shows an estimate and needs an explicit confirm click.
- Templates Studio uses one serialisable design model and canvas renderer for catalogue previews, editing and exports so templates cannot drift from their actual results.
- Template favourites, recent IDs and custom designs (including uploaded media) use a separate browser IndexedDB store to preserve the existing gallery without schema changes.
- Browser assistant tools register in their owning screens via useWebMCP and use shared privacy-safe telemetry; this preserves screen scope without exposing stored media remotely.
- Remote MCP uses SDK-generated routes at /mcp and exposes only built-in template data and pure prompt generation; browser stores and credential-backed AI actions stay outside the public server.
