import { describe, expect, it } from "vitest";
import { toProviderMessages } from "@/lib/chat";

describe("AI chat requests", () => {
  it("sends an uploaded photo as an image input with the user's prompt", () => {
    const image = "data:image/jpeg;base64,abc123";
    const [message] = toProviderMessages([{ role: "user", content: "Describe this place", image }]);

    expect(message?.content).toEqual([
      { type: "text", text: "Describe this place" },
      { type: "image_url", image_url: { url: image } },
    ]);
  });

  it("keeps ordinary text messages unchanged", () => {
    const [message] = toProviderMessages([{ role: "user", content: "Namaste" }]);
    expect(message?.content).toBe("Namaste");
  });
});
