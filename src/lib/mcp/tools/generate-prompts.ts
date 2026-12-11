import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { STYLES } from "../../flow-prompts";
import { generatePublicPrompts } from "../catalogue";

export default defineTool({
  name: "generate_flow_prompts",
  title: "Create Flow scene prompts",
  description: "Turn a supplied story into up to eight deterministic scene prompts with camera and lighting directions; does not call Google Flow or generate video.",
  inputSchema: {
    story: z.string().min(1).max(2000).describe("Story to split into scene beats."),
    subject: z.string().max(1000).optional().describe("Main character to keep consistent across scenes."),
    setting: z.string().max(1000).optional().describe("Scene location."),
    style: z.enum(STYLES).optional().describe("Visual style; defaults to Cinematic film."),
    aspect: z.enum(["16:9", "9:16"]).optional().describe("Frame; defaults to 16:9."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ story, subject, setting, style, aspect }) => {
    try {
      const scenes = generatePublicPrompts(story, { subject: subject ?? "", setting: setting ?? "", style: style ?? "Cinematic film", aspect: aspect ?? "16:9" });
      return { content: [{ type: "text", text: scenes.map(s => `Scene ${s.scene}: ${s.prompt}`).join("\n\n") }], structuredContent: { scenes } };
    } catch { throw new ToolError("Write a story containing at least one scene."); }
  },
});