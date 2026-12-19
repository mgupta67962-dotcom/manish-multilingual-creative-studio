export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  image?: string | undefined;
  images?: string[] | undefined;
};

export type ProviderMessage = {
  role: "user" | "assistant";
  content: string | Array<
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } }
  >;
};

export const FLOW_SYSTEM = `You are MANISH AI Flow Scene & Prompt Studio. Turn the user's story into copy-ready, scene-by-scene prompts for Google Flow.
Use one scene per story beat, up to 8 scenes. For every scene include: shot size and visual description, subject appearance, action and emotion, environment, one specific camera direction (pan, tilt, zoom, dolly, tracking, or static), cinematic lighting, duration, and aspect ratio.
Keep character identity, clothing, props, and environment consistent across scenes. Do not add unrelated subjects or events. If photos are attached, use them as visual references for visible subject, clothing, object, setting, colour, and style details; never ignore them or invent details that contradict them.
Write prompts in English unless the user requests another language. Preserve any requested dialogue. Output only scene prompts headed “Scene 1”, “Scene 2”, and so on, with clear labels and no preamble.`;

export function toProviderMessages(messages: ChatMessage[]): ProviderMessage[] {
  return messages.map((message) => {
    const images = message.images?.length
      ? message.images
      : message.image
        ? [message.image]
        : [];

    if (!images.length) {
      return { role: message.role, content: message.content };
    }

    return {
      role: message.role,
      content: [
        {
          type: "text" as const,
          text: message.content.trim() || "Please analyze these images.",
        },
        ...images.map((url) => ({
          type: "image_url" as const,
          image_url: { url },
        })),
      ],
    };
  });
}
