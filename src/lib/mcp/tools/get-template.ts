import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { getPublicTemplate } from "../catalogue";

export default defineTool({
  name: "get_template",
  title: "Read a built-in template",
  description: "Read a public built-in template's dimensions, typography, animation and editable scene text; never reads saved designs or media.",
  inputSchema: { id: z.string().max(100).describe("Built-in template ID returned by list_templates.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ id }) => {
    try {
      const template = getPublicTemplate(id);
      return { content: [{ type: "text", text: JSON.stringify(template) }], structuredContent: { template } };
    } catch { throw new ToolError("Unknown built-in template ID. Use list_templates to find one."); }
  },
});