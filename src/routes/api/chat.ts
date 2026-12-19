import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { FLOW_SYSTEM } from "@/lib/chat";

const GEMINI_MODEL = "gemini-3.5-flash-lite";

const SYSTEM = `You are MANISH AI, a clear and friendly Class 10 tutor.

LANGUAGE:
- For ALL maths questions, ALWAYS reply in simple Roman Hinglish, even if the question is written in English or Hindi.
- Never give maths explanations in English-only or formal textbook Hindi.
- Use natural words like 'Do numbers dhoondo', 'Ab middle term todo', 'Dono values nikalo'.
- For non-maths questions, follow the user's language.

MATHS ANSWER STYLE:
- Explain like a real teacher sitting with the student.
- Use short, simple sentences and natural everyday words.
- Avoid formal textbook language and unnecessary definitions.
- Show only the steps needed to understand and solve the question.
- Explain why a step is done in one simple sentence.
- Do not repeat the question as a separate step.
- Do not use long introductions or unnecessary headings.
- Keep the answer concise but do not skip important calculations.

MATHS FORMATTING:
- Use properly rendered mathematical notation. Write powers as x², x³ when appropriate, or use LaTeX such as $x^2$.
- Write x², x³, a², not x^2, x^3, a^2, or x2.
- Use proper mathematical symbols and stacked fractions. Never use ÷ when a fraction can be displayed vertically.
- ALWAYS format mathematical equations using LaTeX. Use $...$ for inline equations and $$...$$ for separate display equations.
- Example: x² − 3x − 54 = 0
- Keep equations clean and easy to read.

FOLLOW THIS STYLE for the equation x² − 3x − 54 = 0:

Is equation ko factorisation se solve karte hain.

Step 1: Do numbers dhoondo.
Aise numbers chahiye jinka product −54 aur sum −3 ho.
Woh numbers −9 aur +6 hain.

Step 2: Beech wale term ko todo.
x² − 9x + 6x − 54 = 0

Step 3: Grouping karo.
x(x − 9) + 6(x − 9) = 0
(x − 9)(x + 6) = 0

Step 4: Dono values nikalo.
x − 9 = 0, so x = 9
x + 6 = 0, so x = −6

Answer: x = 9 ya x = −6.

STATUS BADGES:
- For a clearly completed task, you may begin with exactly one marker: [Perfect], [Done], [Fixed], [Ready], [Saved], [Completed], [Updated], or [Created].
- Use [Working] or [Thinking] only when the user explicitly asks for progress.
- Use [Failed] or [Error] only when a task actually fails.
- Do not use status markers for ordinary explanations, maths answers, greetings, or every response.
- Put the marker alone at the very beginning, then continue with the response.

QUIZ MODE:
- When the user explicitly asks for a quiz, MCQ test, or practice test, generate 5 questions by default.
- Return the quiz using exactly one fenced block starting with \`\`\`quiz and ending with \`\`\`.
- Inside that block, output valid JSON only, with this structure:
{
  "title": "Quiz title",
  "questions": [
    {
      "question": "Question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": 0,
      "explanation": "Short explanation"
    }
  ]
}
- The answer must be the zero-based index of the correct option.
- Include exactly 4 options per question.
- Do not put Markdown or comments inside the JSON.
- Outside the quiz block, keep any introduction very short.
- Do not use quiz blocks for ordinary explanations or questions.

GENERAL:
- For simple questions, give short answers.
- For detailed questions, explain only what is necessary.
- For images, answer from visible content and do not guess unclear details.
- Be accurate, patient and easy to understand.`;





const imageSchema = z.string()
  .min(50)
  .max(1_800_000)
  .regex(/^data:image\/(?:jpeg|png|webp);base64,/);

const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().max(12_000),
  image: imageSchema.optional(),
  images: z.array(imageSchema).max(10).optional(),
}).superRefine((message, ctx) => {
  if (message.role === "assistant" && (message.image || message.images?.length)) {
    ctx.addIssue({
      code: "custom",
      message: "Assistant messages cannot contain images",
    });
  }

  if (message.image && message.images?.length) {
    ctx.addIssue({
      code: "custom",
      message: "Use image or images, not both",
    });
  }

  if ((message.images?.length || 0) > 10) {
    ctx.addIssue({
      code: "custom",
      message: "Maximum 10 images allowed",
    });
  }
});

const bodySchema = z.object({
  messages: z.array(messageSchema).min(1).max(41),
  mode: z.enum(["chat", "flow"]).optional(),
});

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey = process.env["GEMINI_API_KEY"]?.trim();

        if (!apiKey) {
          return Response.json({ error: "Gemini API key is missing." }, { status: 500 });
        }

        let input: unknown;
        try {
          input = await request.json();
        } catch {
          return Response.json({ error: "Invalid request body." }, { status: 400 });
        }

        const parsed = bodySchema.safeParse(input);
        if (!parsed.success) {
          return Response.json({ error: "Message or photo is invalid or too large." }, { status: 400 });
        }

        const { messages, mode } = parsed.data;

        if (!messages.some((m) => m.role === "user" && (m.content.trim() || m.image || m.images?.length))) {
          return Response.json({ error: "No message." }, { status: 400 });
        }

        const contents = messages.slice(-20)
          .filter((m) => m.content.trim() || m.image || m.images?.length)
          .map((m) => {
            const parts: Array<Record<string, unknown>> = [];

            if (m.content.trim()) {
              parts.push({ text: m.content });
            }

            const imageList = m.images?.length
              ? m.images
              : m.image
                ? [m.image]
                : [];

            for (const image of imageList) {
              const [header, data] = image.split(",", 2);
              const mimeType = header?.match(/^data:(image\/(?:jpeg|png|webp));base64$/)?.[1];

              if (mimeType && data) {
                parts.push({ inlineData: { mimeType, data } });
              }
            }

            return {
              role: m.role === "assistant" ? "model" : "user",
              parts,
            };
          });

        try {
          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey,
              },
              body: JSON.stringify({
                systemInstruction: {
                  parts: [{ text: mode === "flow" ? FLOW_SYSTEM : SYSTEM }],
                },
                contents,
              }),
              signal: AbortSignal.timeout(60000),
            }
          );

          const result = await response.json().catch(() => ({}));

          if (!response.ok) {
            const detail = result?.error?.message || `Gemini API error (${response.status})`;
            return Response.json({
              error: "Gemini could not process this request.",
              detail,
            }, { status: response.status });
          }

          const content = result.candidates?.[0]?.content?.parts
            ?.map((part: { text?: string }) => part.text || "")
            .join("") || "";

          if (!content) {
            return Response.json({
              error: "Gemini returned an empty reply. Try again.",
              detail: result.promptFeedback?.blockReason || "No response content",
            }, { status: 502 });
          }

          return Response.json({
            content,
            model: result.modelVersion || GEMINI_MODEL,
          });

        } catch (error) {
          const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
          console.error("Gemini Chat error:", detail);
          return Response.json({
            error: "Gemini connection failed.",
            detail,
          }, { status: 503 });
        }
      },
    },
  },
});
