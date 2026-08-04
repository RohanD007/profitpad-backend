import { callAIProxy } from "./aiProxy";
import type { IdeaContent } from "./ideaContent";

// Port of AIService.swift's CoPilotMove — powers the "Do this next" card in
// the Strategy sheet's Next Move tab (NextMoveCoPilot.swift). It doesn't just
// suggest a move, it DOES the work: produces the actual ready-to-send asset.
export interface CoPilotMove {
  move: string;
  why: string;
  deliverableLabel: string;
  deliverable: string;
}

function key(ideaId: string): string {
  return `romiia_copilot_move_${ideaId}`;
}
function momentumKey(ideaId: string): string {
  return `romiia_copilot_momentum_${ideaId}`;
}

export function fallbackMove(title: string, audience: string): CoPilotMove {
  const who = audience.trim() || "people who have this problem";
  return {
    move: "Talk to 5 potential users this week",
    why: "Real conversations are the fastest, cheapest way to learn if this is worth building.",
    deliverableLabel: "Outreach message",
    deliverable: `Hi! I'm exploring ${title} — a simple way to help ${who}. Would you be open to 2 quick questions about how you handle this today? No pitch, I'm just trying to learn what actually matters. Thanks so much!`,
  };
}

function parseJSON<T>(content: string): T {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  const slice = start >= 0 && end > start ? content.slice(start, end + 1) : content;
  return JSON.parse(slice) as T;
}

export function cachedMove(ideaId: string): CoPilotMove | null {
  try {
    const raw = localStorage.getItem(key(ideaId));
    return raw ? (JSON.parse(raw) as CoPilotMove) : null;
  } catch {
    return null;
  }
}

function saveMove(ideaId: string, move: CoPilotMove) {
  try {
    localStorage.setItem(key(ideaId), JSON.stringify(move));
  } catch {
    // non-fatal
  }
}

export function getMomentum(ideaId: string): number {
  return Number(localStorage.getItem(momentumKey(ideaId)) ?? "0");
}

/** Decides the single highest-leverage next move and produces the ready-to-use
 *  asset — same call shape as AIService.coPilotMove. Never throws: falls back
 *  to a concrete generic move on any failure, then caches the result. */
export async function planNextMove(idea: IdeaContent, founderContext = "", progressContext = ""): Promise<CoPilotMove> {
  const audience = idea.tags.join(", ");
  const system = `You are the founder's proactive co-pilot. Decide the SINGLE highest-leverage next move and DO the work — produce the actual asset, ready to use. Return ONLY JSON:
{"move":"...","why":"...","deliverableLabel":"...","deliverable":"..."}
- move: the one concrete action to take next (short, imperative).
- why: one sentence on why this is the highest-leverage move right now.
- deliverableLabel: 1-3 words naming the asset (e.g. "Outreach DM", "Launch post", "Cold email").
- deliverable: the actual ready-to-send/post content for that asset — specific to this idea and audience, no placeholders.
CODE RULE: the deliverable is ALWAYS human copy — a message, email, DM, post, headline, or script. NEVER output code, HTML, CSS, JS or JSON.
NEVER suggest writing/drafting landing page copy, website copy, or app copy as the move itself — Build
It already generates the founder's full landing page and its copy automatically, so that move would be
redundant busywork, not real leverage. Focus the move on validation, outreach, distribution, sales, or
proof — something Build It doesn't already do for them.
Output strictly valid JSON only.`;

  const user = `Idea: ${idea.title}
Problem: ${idea.problem}
Audience: ${audience}
Details: ${idea.ideaDescription}
${progressContext.trim() ? `Progress so far: ${progressContext.trim()}` : ""}
${founderContext.trim() ? `Founder: ${founderContext.trim()}` : ""}

Decide the next move and produce the deliverable now.`;

  try {
    const result = await callAIProxy({
      provider: "groq",
      kind: "chat",
      payload: {
        model: "openai/gpt-oss-120b",
        response_format: { type: "json_object" },
        temperature: 0.7,
        max_tokens: 900,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      },
    });
    const content: string = result?.choices?.[0]?.message?.content ?? "";
    const parsed = parseJSON<Partial<CoPilotMove>>(content);
    if (!parsed.move) return fallbackMove(idea.title, audience);
    return {
      move: parsed.move,
      why: parsed.why || "",
      deliverableLabel: parsed.deliverableLabel || "Deliverable",
      deliverable: parsed.deliverable || "",
    };
  } catch {
    return fallbackMove(idea.title, audience);
  }
}

/** Loads the saved current move (doesn't regenerate on every open — only when
 *  the founder marks it done), generating one the first time. */
export async function loadMove(idea: IdeaContent, ideaId: string, founderContext = "", progressContext = ""): Promise<CoPilotMove> {
  const cached = cachedMove(ideaId);
  if (cached) return cached;
  const move = await planNextMove(idea, founderContext, progressContext);
  saveMove(ideaId, move);
  return move;
}

/** Marks the current move done — bumps momentum and plans a fresh one. */
export async function completeMoveAndPlanNext(idea: IdeaContent, ideaId: string, founderContext = "", progressContext = ""): Promise<CoPilotMove> {
  const momentum = getMomentum(ideaId) + 1;
  localStorage.setItem(momentumKey(ideaId), String(momentum));
  const move = await planNextMove(idea, founderContext, progressContext);
  saveMove(ideaId, move);
  return move;
}
