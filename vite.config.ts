import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/tanstack/vite";
import netlify from "@netlify/vite-plugin-tanstack-start";

const isNetlify = process.env['NETLIFY'] === "true";

export default defineConfig({
  nitro: false,
  vite: {
    plugins: [
      mcpPlugin(),
      ...(isNetlify ? [netlify()] : []),
    ],
  },
  tanstackStart: {
    server: {
      entry: "server",
    },
  },
});
