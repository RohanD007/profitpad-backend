import type { IdeaContent, StoredIdea } from "./ideaContent";
import { generateLandingPage, publishLandingPage, cachedLandingHTML } from "./landingPage";
import { hasValidProof, setProof, verifyLink } from "./buildJourney";
import { callAIProxy } from "./aiProxy";
import { recordActivity } from "./streak";

export interface AgentRun {
  date: string; // ISO
  publishedURL: string | null;
  verifiedMilestoneIDs: string[];
  nextMoveTitle: string | null;
  nextMoveWhy: string | null;
}

function historyKey(ideaId: string): string {
  return `romiia_agent_runs_${ideaId}`;
}

export function loadAgentRuns(ideaId: string): AgentRun[] {
  try {
    const raw = localStorage.getItem(historyKey(ideaId));
    return raw ? (JSON.parse(raw) as AgentRun[]) : [];
  } catch {
    return [];
  }
}

function recordRun(ideaId: string, run: AgentRun) {
  const list = loadAgentRuns(ideaId);
  list.push(run);
  const trimmed = list.slice(-50);
  try {
    localStorage.setItem(historyKey(ideaId), JSON.stringify(trimmed));
  } catch {
    // non-fatal
  }
}

async function planNextMove(idea: IdeaContent): Promise<{ move: string; why: string } | null> {
  const system = `You are Romiia's autonomous co-pilot. Given a business idea and its current state,
suggest the SINGLE most valuable next action the founder should take right now. Return ONLY JSON:
{"move": "<one concrete action, one sentence>", "why": "<one sentence on why this, why now>"}`;
  const user = `Idea: ${idea.title}
Tagline: ${idea.tagline}
Description: ${idea.ideaDescription}
Already-planned actions: ${idea.actions.join(", ")}
Next step on file: ${idea.nextStep}`;

  try {
    const result = await callAIProxy({
      provider: "groq",
      kind: "chat",
      payload: {
        model: "openai/gpt-oss-120b",
        response_format: { type: "json_object" },
        temperature: 0.7,
        max_tokens: 400,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      },
    });
    const content: string = result?.choices?.[0]?.message?.content ?? "";
    const start = content.indexOf("{");
    const end = content.lastIndexOf("}");
    const parsed = JSON.parse(start >= 0 && end > start ? content.slice(start, end + 1) : content) as {
      move?: string;
      why?: string;
    };
    if (!parsed.move) return null;
    return { move: parsed.move, why: parsed.why ?? "" };
  } catch {
    return null;
  }
}

/**
 * One Romiia Agent pass — the web equivalent of RomiiaAgent.swift's
 * run(idea:founderCtx:progressCtx:). Same honesty rule: the ONLY milestone
 * it will ever auto-mark done is "b1" (landing page), and only after
 * publishing produces a real, fetchable URL. Every other milestone still
 * needs the founder to attach their own proof.
 */
export async function runAgent(idea: StoredIdea, dek?: CryptoKey): Promise<AgentRun> {
  const run: AgentRun = {
    date: new Date().toISOString(),
    publishedURL: null,
    verifiedMilestoneIDs: [],
    nextMoveTitle: null,
    nextMoveWhy: null,
  };

  try {
    const alreadyProven = hasValidProof(idea.id, "b1");
    let html = cachedLandingHTML(idea.id);
    if (!html) {
      html = await generateLandingPage(idea, idea.id, dek);
    }
    if (html) {
      const url = await publishLandingPage(idea.id, html);
      run.publishedURL = url;
      if (!alreadyProven) {
        const live = await verifyLink(url);
        if (live) {
          setProof(idea.id, "b1", url, true);
          run.verifiedMilestoneIDs.push("b1");
        }
      }
    }
  } catch {
    // Publishing can fail (e.g. storage bucket not reachable) — the agent
    // still reports whatever else it managed to do.
  }

  const move = await planNextMove(idea);
  if (move) {
    run.nextMoveTitle = move.move;
    run.nextMoveWhy = move.why;
  }

  recordRun(idea.id, run);
  recordActivity();
  return run;
}
