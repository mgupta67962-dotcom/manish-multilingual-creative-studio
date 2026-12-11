import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { listPublicTemplates } from "../catalogue";

export default defineTool({
  name: "list_templates",
  title: "Browse free studio templates",
  description: "List public built-in image or video templates, optionally filtered by search and category.",
  inputSchema: {
    kind: z.enum(["image", "video"]).describe("Template type."),
    search: z.string().max(200).optional().describe("Search by template name, category or headline."),
    category: z.string().max(100).optional().describe("Exact category name; omit for all categories."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ kind, search, category }) => {
    const templates = listPublicTemplates(kind, search, category);
    return { content: [{ type: "text", text: templates.length ? templates.map(t => `${t.id}: ${t.name} — ${t.category}, ${t.width} × ${t.height}`).join("\n") : "No matching built-in templates." }], structuredContent: { templates } };
  },
});