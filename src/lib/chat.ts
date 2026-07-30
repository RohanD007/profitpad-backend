import { callAIProxy } from "./aiProxy";
import type { IdeaContent } from "./ideaContent";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatReply {
  reply: string;
  /** Present when the AI proposes a concrete edit to the idea — the caller
   *  shows a preview and only applies it if the founder accepts. */
  patch: Partial<IdeaContent> | null;
}

function ideaSummary(idea: IdeaContent): string {
  return `Title: ${idea.title}
Tagline: ${idea.tagline}
Description: ${idea.ideaDescription}
Monetization: ${idea.monetization.join(", ")}
Actions: ${idea.actions.join(", ")}
Next step: ${idea.nextStep}`;
}

/** A cofounder-style chat scoped to one idea. If the founder asks for a
 *  change ("make the tagline punchier", "add a subscription option"), the
 *  model returns a `patch` the UI can preview and apply — mirrors
 *  IdeaDeepChatService.editPatch on iOS, simplified to the most common
 *  editable fields. */
export async function chatWithIdea(idea: IdeaContent, history: ChatMessage[], message: string): Promise<ChatReply> {
  const system = `You are Romiia's cofounder chat for one specific business idea. Be direct, sharp, and
useful — a real cofounder, not a generic assistant. You can discuss strategy, answer questions, or make
concrete edits to the idea when asked.

Current idea:
${ideaSummary(idea)}

If (and only if) the founder is asking you to CHANGE the idea (title, tagline, description,
monetization, or actions), respond with JSON:
{"reply": "<short confirmation of what you changed and why>", "patch": {"title"?: string, "tagline"?: string, "ideaDescription"?: string, "monetization"?: string[], "actions"?: string[]}}
Only include fields that actually changed in "patch".

Otherwise (just discussing/answering), respond with JSON:
{"reply": "<your answer>", "patch": null}

Always return ONLY that JSON object, nothing else.`;

  const messages = [
    { role: "system" as const, content: system },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: "user" as const, content: message },
  ];

  const result = await callAIProxy({
    provider: "groq",
    kind: "chat",
    payload: {
      model: "openai/gpt-oss-120b",
      response_format: { type: "json_object" },
      temperature: 0.7,
      max_tokens: 900,
      messages,
    },
  });

  const content: string = result?.choices?.[0]?.message?.content ?? "";
  try {
    const start = content.indexOf("{");
    const end = content.lastIndexOf("}");
    const parsed = JSON.parse(start >= 0 && end > start ? content.slice(start, end + 1) : content) as {
      reply?: string;
      patch?: Partial<IdeaContent> | null;
    };
    return { reply: parsed.reply || content, patch: parsed.patch ?? null };
  } catch {
    return { reply: content || "Sorry, I didn't catch that — try rephrasing.", patch: null };
  }
}
