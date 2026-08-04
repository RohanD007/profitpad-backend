import type { IdeaContent, StoredIdea } from "./ideaContent";
import { generateLandingPage, publishLandingPage, cachedLandingHTML, withRomiiaBadge } from "./landingPage";
import { deployToHatchable, HatchableNotConnectedError } from "./hatchable";
import { hasValidProof, setProof, verifyLink } from "./buildJourney";
import { loadValidation } from "./validate";
import { redditStatus, postToReddit } from "./reddit";
import { sendWelcomeEmails } from "./email";
import { callAIProxy } from "./aiProxy";
import { recordActivity } from "./streak";

export interface RedditDraft {
  subreddit: string;
  title: string;
  text: string;
}

export interface AgentRun {
  date: string; // ISO
  publishedURL: string | null;
  verifiedMilestoneIDs: string[];
  nextMoveTitle: string | null;
  nextMoveWhy: string | null;
  /** How many new landing-page signups got a welcome email this run. */
  emailsSent: number;
  /** A ready-to-post Reddit draft for "l1" — set whenever that milestone
   *  isn't proven yet and Reddit is connected. Never posted automatically;
   *  the founder approves (or edits) it in the Agent sheet, see
   *  approveRedditDraft below. Null once l1 is already proven, or if
   *  Reddit isn't connected (see needsRedditConnect instead). */
  redditDraft: RedditDraft | null;
  /** True when l1 still needs doing but there's no Reddit account connected
   *  to draft/post with — the UI shows a "Connect Reddit" prompt instead of
   *  a draft. */
  needsRedditConnect: boolean;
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
{"move": "<one concrete action, one sentence>", "why": "<one sentence on why this, why now>"}
NEVER suggest writing/drafting landing page copy, website copy, or app copy — Build It (and this same
Agent run) already generates the founder's full landing page and its copy automatically, so that
suggestion is always redundant. Suggest something Build It doesn't already do: validation, outreach,
distribution, sales, or proof.`;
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

/** Deploys the generated app and returns its live URL — Hatchable (a real
 *  *.hatchable.site domain) if the founder has connected their account,
 *  otherwise the Supabase Storage publish path. Either way this is the
 *  SAME artifact used as proof for both b1 ("put up a landing page") and
 *  b2 ("ship a rough first version") — it genuinely is both: a live page
 *  making the promise AND a working v1 a visitor can actually use. */
async function deployApp(idea: StoredIdea, dek: CryptoKey, html: string): Promise<string | null> {
  try {
    // Unconditional for now — the agent doesn't currently know the account's
    // subscription tier (see IdeaDetail.tsx's manual "Deploy" button for the
    // paid-skips-it version). publishLandingPage's own fallback below always
    // carries it too, so every path this function can return is consistent.
    const result = await deployToHatchable(withRomiiaBadge(html), idea.title, idea.id);
    if (result.url) return result.url;
  } catch (err) {
    if (!(err instanceof HatchableNotConnectedError)) {
      console.error("[agent] Hatchable deploy failed, falling back to publish:", err);
    }
  }
  try {
    return await publishLandingPage(idea.id, html);
  } catch (err) {
    console.error("[agent] Publish fallback also failed:", err);
    return null;
  }
}

/** Prepares (never sends) a Reddit draft for "l1" from the idea's Validate
 *  data — reuses the SAME channel/post copy already shown on the Demand
 *  tab, so what the founder approves here is something they've effectively
 *  already seen and could have posted by hand. */
async function draftRedditPost(idea: StoredIdea): Promise<RedditDraft | null> {
  try {
    const v = await loadValidation(idea, idea.id);
    const subreddit = v.channel.replace(/^\/?r\//i, "").trim();
    if (!subreddit || !v.post) return null;
    return { subreddit, title: idea.title, text: v.post };
  } catch {
    return null;
  }
}

/**
 * One Romiia Agent pass — does everything that's genuinely automatable
 * without ever faking proof (see the product's own "it never fakes proof"
 * promise, shown right in the Agent sheet):
 *   - Generates + DEPLOYS the app for real (Hatchable if connected, else a
 *     published Supabase link) and marks b1 + b2 once it's confirmed live.
 *   - Sends a welcome email to anyone who's submitted their email through
 *     the generated app's capture form since the last run.
 *   - Drafts (never auto-sends) a Reddit post for l1 — the founder approves
 *     it with one tap in the Agent sheet via approveRedditDraft below.
 *   - Plans the next move.
 * Deliberately does NOT touch v1/v2/l2/r1/r2 — those need an actual person
 * doing an actual thing (5 real conversations, real users, real revenue, a
 * repeat customer). Auto-checking those would mean fabricating proof, which
 * defeats the entire point of a "reality check" tool.
 */
export async function runAgent(idea: StoredIdea, dek: CryptoKey, userId: string): Promise<AgentRun> {
  const run: AgentRun = {
    date: new Date().toISOString(),
    publishedURL: null,
    verifiedMilestoneIDs: [],
    nextMoveTitle: null,
    nextMoveWhy: null,
    emailsSent: 0,
    redditDraft: null,
    needsRedditConnect: false,
  };

  try {
    const b1Proven = hasValidProof(idea.id, "b1");
    const b2Proven = hasValidProof(idea.id, "b2");
    let html = cachedLandingHTML(idea.id);
    if (!html) {
      html = await generateLandingPage(idea, idea.id, dek);
    }
    if (html) {
      const url = await deployApp(idea, dek, html);
      if (url) {
        run.publishedURL = url;
        const live = await verifyLink(url);
        if (live) {
          if (!b1Proven) {
            setProof(idea.id, "b1", url, true);
            run.verifiedMilestoneIDs.push("b1");
          }
          if (!b2Proven) {
            setProof(idea.id, "b2", url, true);
            run.verifiedMilestoneIDs.push("b2");
          }
        }
      }
    }
  } catch (err) {
    // Deploying can fail (storage/Hatchable unreachable, generation error) —
    // the agent still reports whatever else it managed to do.
    console.error("[agent] Deploy step failed:", err);
  }

  try {
    const emails = await sendWelcomeEmails(idea.id, idea.title);
    run.emailsSent = emails.sent;
  } catch {
    // best-effort — see sendWelcomeEmails' own doc comment
  }

  if (!hasValidProof(idea.id, "l1")) {
    try {
      const connected = await canDraftReddit(userId);
      if (connected) {
        run.redditDraft = await draftRedditPost(idea);
      } else {
        run.needsRedditConnect = true;
      }
    } catch {
      // best-effort — a failed draft just means no draft this run, not a
      // failed Agent run overall
    }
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

/** Called after the founder taps Approve (optionally having edited the
 *  draft first) on a Reddit draft the Agent prepared. Actually posts, and
 *  on success marks l1 done with the resulting post URL as proof — the
 *  ONLY moment l1 is ever marked done, and only from a post that genuinely
 *  went out. */
export async function approveRedditDraft(ideaId: string, draft: RedditDraft): Promise<string> {
  const result = await postToReddit(draft.subreddit, draft.title, draft.text);
  if (!result.url) throw new Error("Reddit didn't return a post URL.");
  setProof(ideaId, "l1", result.url, true);
  recordActivity();
  return result.url;
}

/** Whether this founder has a Reddit account connected — used both by the
 *  Agent sheet (to decide draft vs. connect-prompt) and by runAgent's own
 *  caller if it wants to skip drafting work for a disconnected founder. */
export async function canDraftReddit(userId: string): Promise<boolean> {
  const status = await redditStatus(userId);
  return status.connected;
}

export { draftRedditPost };
