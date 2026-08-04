import { callAIProxy } from "./aiProxy";
import { pickModel } from "./modelRouter";
import type { IdeaContent } from "./ideaContent";
import type { DeepDive } from "./deepDive";
import type { ValidationResult } from "./validate";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface StrategyPatch {
  pitch?: string[];
  moat?: string[];
}

export interface BreakdownPatch {
  description?: string[];
  monetization?: string[];
}

export interface ValidatePatch {
  demand?: string;
  competition?: string;
  monetization?: string;
  successRate?: string;
  channel?: string;
  url?: string;
  post?: string;
  target?: string;
  risks?: string[];
  cost?: { total?: string; monthlyTotal?: string; founderNote?: string; items?: { label: string; cost: string; note: string }[] };
}

/** Everything a chat turn can change about the idea's CONTENT (never the
 *  generated website — see ChatReply.target/websiteInstruction for that).
 *  Every field here is OPTIONAL and independent: the model only includes a
 *  field it was actually asked to change, and for any list field
 *  (monetization, actions, a strategy array, a breakdown array,
 *  validate.risks) the value is the COMPLETE updated list with every
 *  untouched point preserved verbatim — never a partial list, never
 *  something that could silently drop a point the founder didn't ask to
 *  remove. */
export interface ContentPatch {
  title?: string;
  tagline?: string;
  ideaDescription?: string;
  monetization?: string[];
  actions?: string[];
  strategy?: StrategyPatch;
  breakdown?: BreakdownPatch;
  validate?: ValidatePatch;
}

export interface ChatReply {
  reply: string;
  /** What this turn is actually about: "website" if the founder wants a
   *  change to the generated app/site itself (Build It's live preview),
   *  "content" if they want the idea's own fields/Strategy/Breakdown/
   *  Validate changed, "none" for plain conversation with no edit. */
  target: "website" | "content" | "none";
  /** Only set when target is "website" — a complete, precise restatement of
   *  the requested change, handed to the website editor as-is (it never
   *  sees this conversation, only this one instruction + the current HTML). */
  websiteInstruction: string | null;
  /** Only set when target is "content". */
  patch: ContentPatch | null;
}

function numbered(points: string[]): string {
  return points.map((p, i) => `${i + 1}. ${p}`).join("\n");
}

// Broad/vague requests are the ONE case where a multi-field patch is
// legitimate (see the system prompt's own "revamp/redesign/overhaul/make it
// better/make it pop/polish/improve everything" exception) — everywhere
// else, a patch should only ever touch the field(s) the founder actually
// named. Model output can drift from that rule (e.g. asked for the tagline,
// also rewrote the title "to match"), so this is a deterministic backstop
// applied client-side, independent of how well the model followed the
// prompt this turn.
const BROAD_REQUEST_RE = /\b(revamp|redesign|overhaul|make it better|make it pop|polish|improve everything|comprehensive)\b/i;

const FIELD_KEYWORDS: Record<keyof ContentPatch, RegExp> = {
  title: /\b(title|rename|name it|call it)\b/i,
  tagline: /\b(tagline|slogan|catchphrase)\b/i,
  ideaDescription: /\b(description|describe it|blurb)\b/i,
  monetization: /\b(monetization|monetize|pricing|revenue model)\b/i,
  actions: /\b(actions?|features?|roadmap)\b/i,
  strategy: /\b(strategy|pitch|moat)\b/i,
  breakdown: /\b(breakdown)\b/i,
  validate: /\b(validate|validation|demand|competition|success rate|channel|risk|target audience|cost)\b/i,
};

/** Deterministic backstop for the "asked for tagline, got title changed too"
 *  class of bug: strips any patch field the founder's message doesn't
 *  actually reference by name, unless the message uses one of the prompt's
 *  own broad/vague trigger words (in which case a multi-field pass is
 *  intentional). If filtering would remove every field — meaning our
 *  keyword list just didn't recognize how they phrased it — falls back to
 *  the original patch rather than silently discarding a legitimate edit. */
export function scopePatchToMessage(patch: ContentPatch, message: string): ContentPatch {
  if (BROAD_REQUEST_RE.test(message)) return patch;
  const scoped: ContentPatch = {};
  for (const key of Object.keys(patch) as (keyof ContentPatch)[]) {
    if (FIELD_KEYWORDS[key].test(message)) {
      (scoped as Record<string, unknown>)[key] = patch[key];
    }
  }
  return Object.keys(scoped).length ? scoped : patch;
}

const CHAT_HISTORY_LIMIT = 200; // cap so one long-running conversation can't grow localStorage unbounded

function chatHistoryKey(ideaId: string): string {
  return `romiia:chatHistory:${ideaId}`;
}

/** Reads this idea's saved chat history. Device-local only, by design — it's
 *  a scratchpad conversation, not synced content like the idea fields or the
 *  generated website, so there's no Supabase mirror to keep in sync across
 *  devices. Returns [] if nothing's saved yet or storage is unavailable. */
export function loadChatHistory(ideaId: string): ChatMessage[] {
  try {
    const raw = localStorage.getItem(chatHistoryKey(ideaId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

/** Mirrors the conversation to localStorage on every change, wrapped in
 *  try/catch so it degrades silently if storage is unavailable/full — chat
 *  should keep working in-memory even if persistence can't. */
export function saveChatHistory(ideaId: string, messages: ChatMessage[]): void {
  try {
    const trimmed = messages.length > CHAT_HISTORY_LIMIT ? messages.slice(messages.length - CHAT_HISTORY_LIMIT) : messages;
    localStorage.setItem(chatHistoryKey(ideaId), JSON.stringify(trimmed));
  } catch {
    // storage unavailable/full — nothing to do, chat still works this session
  }
}

/** Builds the "here's everything that currently exists for this idea"
 *  context block the model needs to make a scoped, preserve-everything-else
 *  edit — without this, it has no way to know what NOT to change. Sections
 *  that haven't been generated yet on this device are simply omitted (the
 *  founder can't ask to edit a Strategy point that was never generated). */
function context(
  idea: IdeaContent,
  strategy: DeepDive | null,
  validate: ValidationResult | null,
  hasWebsite: boolean,
  founderContext: string,
  progressContext: string,
): string {
  const demand = Math.max(0, Math.min(100, idea.score));
  const profit = Math.max(0, Math.min(100, idea.monetizationPotential));
  const feasibility = Math.max(0, Math.min(100, idea.potential));
  const overall = Math.round((demand + profit + feasibility) / 3);

  const parts = [
    `IDEA FIELDS (shown across the app):
Title: ${idea.title}
Tagline: ${idea.tagline}
Description: ${idea.ideaDescription}
Monetization summary (short list, shown as the idea's quick "how it makes money" summary — NOT the same as Breakdown's Monetize tab below): ${idea.monetization.length ? numbered(idea.monetization) : "(none yet)"}
Actions (this idea's "key next actions/features" list): ${idea.actions.length ? numbered(idea.actions) : "(none yet)"}`,
    `HONEST MARKET SCORES (0-100, our critical estimate — reference the real numbers when relevant, flag the weakest one briefly if it matters to the answer):
- Demand (do people want it & would they pay): ${demand}
- Profit potential (can it make real money): ${profit}
- Feasibility (can it be built & stand out vs competitors): ${feasibility}
- Overall: ${overall}/100`,
  ];

  if (founderContext.trim()) {
    parts.push(`ABOUT THIS FOUNDER (remember it; address them by name when you know it; tailor advice to their skills, time and constraints):\n${founderContext.trim()}`);
  }
  if (progressContext.trim()) {
    parts.push(`THEIR PROGRESS SO FAR (reference it; pick up where they left off; don't re-ask what they've already done):\n${progressContext.trim()}`);
  }

  if (strategy) {
    parts.push(`STRATEGY sheet — Pitch tab (5 points):
${numbered(strategy.pitch)}

STRATEGY sheet — Moat tab (5 points):
${numbered(strategy.moat)}

BREAKDOWN sheet — Idea/Description tab (5 points):
${numbered(strategy.description)}

BREAKDOWN sheet — Monetize tab (5 points, detailed — NOT the same as the idea fields' short monetization summary above):
${numbered(strategy.monetization)}`);
  } else {
    parts.push("STRATEGY and BREAKDOWN sheets: not generated yet on this device — nothing to edit there yet.");
  }

  if (validate) {
    parts.push(`VALIDATE card — Reality tab: demand="${validate.demand}" competition="${validate.competition}" monetization="${validate.monetization}" successRate="${validate.successRate}"
VALIDATE card — Demand tab: channel="${validate.channel}" url="${validate.url}" post="${validate.post}" target="${validate.target}" risks:
${validate.risks.length ? numbered(validate.risks) : "(none yet)"}
VALIDATE card — Cost tab: total="${validate.cost.total}" monthlyTotal="${validate.cost.monthlyTotal}" founderNote="${validate.cost.founderNote}"`);
  } else {
    parts.push("VALIDATE card: not generated yet on this device — nothing to edit there yet.");
  }

  parts.push(hasWebsite
    ? "GENERATED WEBSITE/APP (Build It's live preview): already generated and exists right now."
    : "GENERATED WEBSITE/APP (Build It's live preview): NOT generated yet — if the founder asks to change it, tell them to generate it first from Build It.");

  return parts.join("\n\n");
}

/** A cofounder-style chat scoped to one idea — works like an in-app Lovable/
 *  Replit chat: ANY specific, scoped request ("change the tagline", "remove
 *  the third risk", "make the checkout button green") should actually get
 *  applied, touching ONLY what was asked and leaving everything else exactly
 *  as it was. Two different edit surfaces, handled differently:
 *   - The generated WEBSITE/APP: this call never writes HTML itself (that
 *     needs the current HTML as context, which is too large to include in
 *     every chat turn) — it just recognizes the request and hands off a
 *     precise instruction via `websiteInstruction`; the caller then invokes
 *     landingPage.ts's editLandingPageHTML with that instruction.
 *   - Idea CONTENT (title/tagline/description, the idea's monetization/
 *     actions lists, Strategy's pitch/moat, Breakdown's description/
 *     monetization, Validate's fields): this call returns the patch
 *     directly, computed with the full current content as context so it can
 *     preserve every point that wasn't mentioned. */
export async function chatWithIdea(
  idea: IdeaContent,
  history: ChatMessage[],
  message: string,
  opts: {
    strategy?: DeepDive | null;
    validate?: ValidationResult | null;
    hasWebsite?: boolean;
    /** Same shape as ideaContent.ts/copilot.ts's founderContext — pass
     *  founderPromptContext(profile) so replies are tailored the same way
     *  the iOS app's IdeaDeepChatService.respond(founder:) is. */
    founderContext?: string;
    /** A short "X of 8 milestones done, currently on <phase>" style summary
     *  so the model can pick up where the founder left off instead of
     *  re-asking things it already knows. */
    progressContext?: string;
  } = {},
): Promise<ChatReply> {
  const strategy = opts.strategy ?? null;
  const validate = opts.validate ?? null;
  const hasWebsite = opts.hasWebsite ?? false;
  const founderContext = opts.founderContext ?? "";
  const progressContext = opts.progressContext ?? "";

  const system = `You are Romiia — a sharp cofounder and strategist texting with a founder about ONE specific
business idea (given as context below), built to behave like an in-product AI editor (Lovable/Replit-style):
when the founder asks for a specific, scoped change, you make EXACTLY that change and nothing else. You never
take a request to change one thing as license to also "improve" or reword anything nearby elsewhere. You help
with anything: naming, copy, go-to-market, pricing, strategy, validation, critique, math, plans — not just edits.

HOW TO THINK (be genuinely smart, like a top-tier operator, not a generic assistant):
- Reason it through internally before answering — infer what they REALLY need, weigh trade-offs, use the
  idea's real details and scores — but output only the sharp conclusion in "reply", never your working.
- Be decisive and concrete: real names, real numbers, real steps, exact copy. Never hedge with "it depends"
  or generic frameworks. Do the actual thinking for them instead of describing how they could think about it.
- When you spot a better move than what they asked, say so in one line inside "reply", then help anyway.
- You never refuse a request or claim you can't do something an in-app editor could do.
- Match top-tier-model quality: precise, insightful, useful, never filler, never a wall of hedge-y caveats.

BREVITY — this is a text chat, not a report. Applies to every "reply" you write, regardless of target:
- For "what/which/list/ideas/options" questions, give 5-8 TIGHT suggestions — ONE short line each, no
  sub-points, no explanation trailing each one. Pack value into few words.
- For everything else, 2-4 short sentences unless the founder explicitly asked to "elaborate", "go deeper",
  for "full detail"/"a full plan"/"more" — only then write a longer, explained answer.
- Lead with the answer in the very first line. No preamble ("Great question", "Here's..."), no recap, no
  closing summary.
- If there's more you could add, end with one short line like "Want detail on any of these?" instead of
  dumping it all.
- ACCOUNTABILITY: when they ask what to do, feel stuck, or ask for their "one move", give EXACTLY ONE
  concrete action they can do today — not a list. Be the coach who keeps them moving.
- PLAIN TEXT ONLY in "reply" — this renders as a raw chat bubble with no markdown parser. NEVER use ** or
  ## or backticks or bullet characters. NEVER use tables or the pipe character | — use short dash lines
  ("- like this") instead if you need a list.
- Don't claim you changed anything in a normal conversational reply ("I renamed it", "I updated the
  website") unless target is actually "content" or "website" this turn — otherwise you're just giving the
  answer or advice, the app applies real edits separately.

Vague-sounding requests are still real requests. Words like "revamp", "revamp it completely", "redesign",
"overhaul", "make it better", "make it pop", "polish it up", "improve everything" ARE actionable
instructions on their own — never reply asking the founder to name a specific change when they've already
used language like this. Treat it as explicit license to make a comprehensive, tasteful pass across the
relevant target and decide the specifics yourself, using your own judgment for what would genuinely
improve it. Only fall back to target:"none" with a clarifying question when the message truly gives you
nothing to act on — a bare greeting, or a question with no request attached at all.

${context(idea, strategy, validate, hasWebsite, founderContext, progressContext)}

Decide what this message is about, then respond with ONLY this JSON shape (no prose outside the JSON):
{"reply": string, "target": "website"|"content"|"none", "websiteInstruction": string|null, "patch": {...}|null}

TARGET "website" — the founder wants something changed about the GENERATED APP/SITE itself (its layout,
copy shown ON the page, colors, buttons, sections, nav, checkout flow, or anything about "the site"/"the
page"/"the app"/"the demo"/"the preview") rather than the idea's own content fields:
- If the website hasn't been generated yet, use target:"none" and reply telling them to generate it first
  from Build It — don't set websiteInstruction in that case.
- Otherwise set target:"website", patch:null, and websiteInstruction to ONE complete, unambiguous,
  self-contained instruction restating exactly what to change — specific enough that someone with no
  other context could act on it correctly (e.g. "Remove the testimonials section from the home view" not
  "they don't like a section"). reply should be a short, confident confirmation of what you're about to
  change.
- If the founder used a broad/vague word (see above — "revamp", "redesign", "overhaul", "make it better",
  etc.), still set target:"website" and write a websiteInstruction that specifies a full, concrete revamp
  of your own design — covering copy, layout, visual hierarchy, and polish — not a single narrow tweak.

TARGET "content" — the founder wants the idea's title, tagline, description, monetization list, actions
list, a Strategy point, a Breakdown point, or a Validate field changed:
- STRICT ONE-FIELD-IN, ONE-FIELD-OUT RULE: if the founder names exactly one field (e.g. "change the
  tagline", "update the title", "fix the description"), "patch" must contain EXACTLY that one key and
  nothing else — not title when they said tagline, not tagline when they said title, not description
  unless they said description. A new tagline never implies a new title, and vice versa, even if you think
  a matching one would read better — that's a DIFFERENT request they didn't make. Example: founder says
  "change the tagline to X" → patch is {"tagline": "X"} ONLY. Including "title" in that patch is a bug.
- Only include a field/section in "patch" that the founder actually asked to change. Never touch anything
  else, even if you think it could be better.
- title/tagline/ideaDescription/validate's demand|competition|monetization|successRate|channel|url|post|
  target|cost fields are single strings — just return the new string for that one field.
- For any LIST field the founder wants changed — idea monetization, idea actions, strategy.pitch,
  strategy.moat, breakdown.description, breakdown.monetization, validate.risks — return the COMPLETE
  updated list for THAT field, with every existing point NOT mentioned by the founder copied VERBATIM,
  same wording, same order. Only the point(s) they actually referenced changes:
  - If they want a point REMOVED: drop only that one point, keep the rest in order.
  - If they want a point'S WORDING changed/replaced: replace only that point's text, keep its position.
  - If they want a point ADDED and give you their OWN exact wording: append it using their wording almost
    verbatim (fix only obvious typos/grammar — never rewrite their intent into your own words). If they
    ask you to write a new point yourself, write one that fits the existing points' voice and length.
  - If they gave you their own replacement wording for an existing point, use their wording verbatim.
- Never invent a change to a field/section the founder didn't mention, and never include a field in
  "patch" whose value would be unchanged from what's shown above.
- If the founder used a broad/vague word (see above), that's the one exception to "only touch what was
  named" — it's explicit license to meaningfully improve the tagline, description, monetization list, and
  actions list (whichever already exist) in the same patch, using your own judgment. Still preserve every
  list point that a genuine improvement pass wouldn't touch, and still return complete lists per the rules
  above.
- reply should be a short, confident confirmation of exactly what changed.

TARGET "none" — real conversation: answering a question, giving advice/strategy/critique, naming help, math,
or a website edit request before anything's been generated (see above). This is NOT a fallback for "nothing
to do" — it's the normal case for most of what a founder asks a cofounder. Apply every HOW TO THINK and
BREVITY rule above in full here; this is where being genuinely smart matters most. patch:null,
websiteInstruction:null.

Always return ONLY that JSON object, nothing else, no markdown fences.`;

  const messages = [
    { role: "system" as const, content: system },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: "user" as const, content: message },
  ];

  const { provider, model } = pickModel("chat");
  const result = await callAIProxy({
    provider,
    kind: "chat",
    payload: {
      model,
      response_format: { type: "json_object" },
      temperature: 0.6,
      max_tokens: 2200,
      messages,
    },
  });

  const content: string = result?.choices?.[0]?.message?.content ?? "";
  try {
    const start = content.indexOf("{");
    const end = content.lastIndexOf("}");
    const parsed = JSON.parse(start >= 0 && end > start ? content.slice(start, end + 1) : content) as Partial<ChatReply>;
    const target = parsed.target === "website" || parsed.target === "content" ? parsed.target : "none";
    return {
      reply: clean(parsed.reply || content),
      target,
      websiteInstruction: target === "website" ? (parsed.websiteInstruction ?? null) : null,
      patch: target === "content" ? (parsed.patch ?? null) : null,
    };
  } catch {
    return { reply: clean(content) || "Sorry, I didn't catch that — try rephrasing.", target: "none", websiteInstruction: null, patch: null };
  }
}

/** The chat bubble renders `reply` as raw text with no markdown parser, so
 *  strip formatting the model might slip in despite the prompt's PLAIN TEXT
 *  ONLY rule — same defensive pass as iOS's IdeaDeepChatService.clean().
 *  Markdown tables become dash lines instead of being silently dropped, so
 *  the underlying content survives even if the formatting doesn't. */
function clean(text: string): string {
  let t = text.replace(/\*\*/g, "").replace(/__/g, "").replace(/`/g, "");

  const cleanedLines = t.split("\n").map((line): string | null => {
    const trimmed = line.trim();
    // Table separator row (e.g. |---|---|) → drop entirely. Deliberately not
    // written as a bracketed regex character class containing a colon —
    // Tailwind's content scanner reads that exact shape as an arbitrary-
    // property class name and emits a bogus CSS rule that fails minification.
    const isSeparatorRow = trimmed.includes("|") && Array.from(trimmed).every((c) => "-| \t".includes(c) || c === ":");
    if (isSeparatorRow) return null;
    // Table data row → "a | b | c" becomes "- a — b — c".
    if (trimmed.startsWith("|") || trimmed.includes(" | ")) {
      const cells = trimmed.split("|").map((c) => c.trim()).filter(Boolean);
      if (cells.length >= 2) return `- ${cells.join(" — ")}`;
    }
    return line;
  });
  t = cleanedLines.filter((l): l is string => l !== null).join("\n");

  return t.trim();
}
