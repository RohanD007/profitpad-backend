import { supabase } from "./supabaseClient";
import { callAIProxy } from "./aiProxy";
import { decryptContent, encryptContent } from "./encryption";

// Mirrors CloudIdeaService.EncIdeaContent (Services/CloudIdeaService.swift) so
// ideas created here are the exact shape the iOS app already stores encrypted
// in the `ideas` table — same account, same idea, either platform.
export interface IdeaContent {
  title: string;
  tagline: string;
  problem: string;
  advantage: string;
  ideaDescription: string;
  monetization: string[];
  actions: string[];
  platforms: string[];
  tags: string[];
  score: number; // market demand (0-100)
  monetizationPotential: number; // profit potential (0-100)
  potential: number; // feasibility (0-100)
  nextStep: string;
  isPatentSafe: boolean;
  /** "buildable" if the raw idea already works as a single-page web app
   *  as-is, "reframed" if the model had to reshape it into a buildable
   *  version (see buildabilityNote for what changed and why). Optional —
   *  ideas generated before this field existed simply won't have it, so
   *  every reader must treat it as possibly absent, not assume it's set. */
  buildabilityVerdict?: "buildable" | "reframed";
  /** Plain-language explanation of what will actually get built and, if
   *  reframed, what the original ask was and why it had to change — the
   *  concrete "yes, and here's exactly how" that a research-only tool like
   *  Buildpad never gives, since it never actually builds anything. */
  buildabilityNote?: string;
  /** Real citations pulled out of the live web-search research pass
   *  (researchIdea) — parsed client-side, since Groq's browser_search tool
   *  returns them as prose, not a structured field (verified against Groq's
   *  docs, not assumed). Empty if research came back empty or without a
   *  parseable SOURCES section. */
  researchSources?: { label: string; url: string }[];
}

export interface StoredIdea extends IdeaContent {
  id: string;
  createdAt: string | null;
  updatedAt: string | null;
  isFavorite: boolean;
  /** Seeds premiumPalette(seed:) so each idea gets a distinct, consistent
   *  accent — mirrors idea.styleSeed on iOS. Falls back to a hash of the id
   *  for rows saved before this column was read back. */
  styleSeed: number;
  /** This idea's live Hatchable URL, if it's ever been deployed — a plain
   *  (unencrypted) column since it's just a public link, not idea content.
   *  Lets Build It show the live link immediately on reopen instead of only
   *  right after a fresh deploy. Set by the hatchable-deploy Edge Function. */
  liveUrl: string | null;
  /** Server-authoritative price (cents) the generated app's real Stripe
   *  Checkout charges — set by the founder in Build It, read by the
   *  create-app-checkout Edge Function by ideaId. Plain (unencrypted) column,
   *  same reasoning as liveUrl, and for the same reason it MUST be readable
   *  server-side without the founder's DEK — a visitor's checkout request
   *  has no way to supply one. Null means checkout stays disabled for this
   *  idea (see PriceRow in IdeaDetail.tsx's Build It sheet). */
  priceCents: number | null;
  priceCurrency: string;
  productName: string | null;
}

function hashSeed(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return h;
}

interface RawIdeaModel {
  title: string;
  hook: string;
  descriptionPoints: string[];
  monetization: string[];
  actions: string[];
  platforms: string[];
  tags: string[];
  marketDemand: number;
  profitPotential: number;
  feasibility: number;
  nextStep: string;
  buildabilityVerdict: "buildable" | "reframed";
  buildabilityNote: string;
}

// Real market research, grounded via Groq's hosted `browser_search` tool
// (openai/gpt-oss-120b, Exa-powered — no separate search API key needed,
// same GROQ_API_KEY the rest of idea gen already uses). This is a genuine
// live web search, not the model guessing from training data — but Groq's
// docs are explicit that browser_search is NOT compatible with
// response_format:"json_object" in the same call, so this has to be its own
// plain-text call, fed into a second JSON-mode call below. Best-effort: a
// search hiccup should degrade idea quality, never block generation outright.
function researchSystemPrompt(): string {
  return `You are Romiia's market research analyst. Before any idea is generated, you
investigate the raw problem/prompt a founder just typed, using real web search.

Research and report on, in plain text with short headed sections (NOT JSON):
1. EXISTING SOLUTIONS — real competitors or similar products/services people already use for this problem (name them if you find any), and roughly what they charge.
2. REAL DEMAND SIGNALS — evidence people actually have this problem: forum threads (Reddit especially — search it directly, don't skip it), reviews, complaints, or explicit statements that a good solution is missing, expensive, or annoying to use.
3. MONETIZATION PATTERNS — how similar products actually make money in this space (subscription, one-time purchase, marketplace commission, ads, etc) and roughly what they charge.
4. BUILDABILITY — could a single-page WEB APP (client-side HTML/CSS/JS, optional real Stripe checkout, browser storage, no custom backend server, no native-only hardware access) realistically deliver the core value here as a first version? If the raw idea as stated needs something that genuinely can't work that way (a physical product, a live two-sided marketplace needing a real database and matching engine, native-only device access), say so plainly and suggest the closest buildable reframing that still solves the real problem.

Be honest and specific — cite what you actually found, don't invent statistics or names. If search turns up little or nothing, say so rather than filling in generic claims. Keep the whole report under 300 words.

Then, on a new line, add a section starting with exactly "SOURCES:" followed by
one bullet per real page you actually visited or found via search, each on its
own line in exactly this format:
- Short label — https://full-url-here
List every distinct real URL you used above — this is what lets a human verify
your claims, so never fabricate a URL and never skip this section if you found
anything at all.`;
}

/** Parses researchIdea()'s raw text into the narrative (shown as grounding
 *  context to the synthesis call) and a structured sources list (shown to
 *  the founder as real, clickable citations — something Buildpad also does,
 *  so this has to actually work, not just gesture at "we did research"). */
function parseResearch(raw: string): { summary: string; sources: { label: string; url: string }[] } {
  const marker = raw.search(/\n?SOURCES:/i);
  const summary = (marker >= 0 ? raw.slice(0, marker) : raw).trim();
  const sourcesBlock = marker >= 0 ? raw.slice(marker) : "";
  const sources: { label: string; url: string }[] = [];
  const lineRe = /^[-•]\s*(.+?)\s*[—–-]\s*(https?:\/\/\S+)\s*$/gm;
  let m: RegExpExecArray | null;
  while ((m = lineRe.exec(sourcesBlock)) !== null) {
    const url = m[2].replace(/[)\].,]+$/, ""); // trim trailing punctuation a model sometimes appends
    const label = m[1].trim();
    if (label && url && !sources.some((s) => s.url === url)) sources.push({ label, url });
  }
  return { summary, sources: sources.slice(0, 6) };
}

async function researchIdea(problem: string): Promise<{ summary: string; sources: { label: string; url: string }[] }> {
  try {
    const result = await callAIProxy({
      provider: "groq",
      kind: "idea",
      payload: {
        model: "openai/gpt-oss-120b",
        temperature: 0.3,
        max_tokens: 900,
        tools: [{ type: "browser_search" }],
        messages: [
          { role: "system", content: researchSystemPrompt() },
          { role: "user", content: `Raw idea/problem from the founder: ${problem}\n\nResearch this now.` },
        ],
      },
    });
    const raw = (result?.choices?.[0]?.message?.content ?? "").trim();
    return parseResearch(raw);
  } catch (err) {
    console.error("Idea research step failed — generating without live grounding:", err);
    return { summary: "", sources: [] };
  }
}

function systemPrompt(founderContext: string, research: string): string {
  const founderBlock = founderContext.trim()
    ? `\n\nTHE FOUNDER (tailor the idea to THEM — it must be something this specific person can realistically build, enjoy, and win with):\n${founderContext.trim()}\nBias toward ideas that fit their skills, available time, budget and interests. Do NOT pick something that needs resources or a team they clearly don't have.`
    : "";
  const researchBlock = research
    ? `\n\nREAL MARKET RESEARCH (just gathered via live web search — ground your idea in this, don't contradict it, and don't inflate the scores beyond what it supports):\n${research}`
    : `\n\n(Live research didn't come back this time — reason carefully from what you actually know, and score conservatively rather than inflating confidence you don't have.)`;

  // Buildpad and similar "idea validation" tools stop at a research report —
  // they never say plainly whether the thing is buildable, and they never
  // build anything. Romiia does both: a concrete verdict, AND the actual
  // app. buildabilityVerdict/buildabilityNote below is what makes that
  // verdict visible to the founder instead of buried inside a 0-100 number.

  return `You are Romiia's idea engine. Given a problem someone notices and their
personal edge/advantage, produce ONE specific, buildable, monetizable micro-business idea.${founderBlock}${researchBlock}

BUILDABILITY — non-negotiable: Romiia will build this as a single-page web app
(client-side HTML/CSS/JS, browser storage, optional real Stripe checkout for
payments, no custom backend server, no native-only device access, no
real-time multi-user database). If the raw idea as stated can't work that way
— a physical product, a live two-sided marketplace needing a real matching
engine, hardware/native-only APIs — do NOT reject it or hand back something
vague. REFRAME it into the closest buildable version that still solves the
real underlying problem (e.g. a marketplace becomes a curated directory +
waitlist + concierge-matched intro; a hardware idea becomes the
software/subscription layer around it; something needing live multi-user
sync becomes a tool that works great on one user's own data plus a simple
shareable link/export).

TOO BASIC — if the raw prompt is thin, generic, or a one-line buzzword (e.g.
"a fitness app", "an app for pets"), do NOT hand back something equally
generic. Use the research above — or, if none came back, real judgment about
what makes similar products actually work — to sharpen it into a specific
mechanism, niche, and monetization model a stranger could picture and pay
for immediately. Never ship a placeholder-sounding idea.

Return ONLY a JSON object, no prose, matching exactly:
{
  "title": string (short, concrete, no generic buzzwords),
  "hook": string (one punchy sentence pitch),
  "descriptionPoints": string[] (3-5 short sentences describing what it is and who it's for),
  "monetization": string[] (2-4 concrete ways it makes money — grounded in what similar products actually charge, if research found any),
  "actions": string[] (3-5 concrete next actions to take this week),
  "platforms": string[] (1-3 platforms/channels — the MVP itself will be a web app/PWA Romiia builds, so list that first; only add a secondary channel like "Chrome extension" or a later native port like "iOS app" if it's genuinely a future step, not the MVP),
  "tags": string[] (2-5 short audience/category tags),
  "marketDemand": number (0-100, honest score grounded in the research above — don't inflate if evidence was thin),
  "profitPotential": number (0-100, honest score grounded in real monetization patterns found),
  "feasibility": number (0-100, honest score for how buildable THIS specific idea is as a single-page web app in one v1 pass),
  "nextStep": string (the single most important next action, one sentence),
  "buildabilityVerdict": "buildable" | "reframed" ("buildable" if the founder's raw idea already works as-is as a single-page web app; "reframed" if you had to reshape it to make it buildable),
  "buildabilityNote": string (2-3 sentences, plain language: exactly what Romiia will actually build — what runs client-side, what needs Stripe checkout if anything, what's deliberately out of scope for v1 — and if reframed, one honest sentence on what the founder originally asked for vs what changed and why)
}
Be concrete and specific to the stated problem and advantage — never generic filler.`;
}

async function generateRawIdea(
  problem: string,
  advantage: string,
  founderContext: string,
  onStage?: (stage: "researching" | "generating") => void,
): Promise<{ raw: RawIdeaModel; researchSources: { label: string; url: string }[] }> {
  onStage?.("researching");
  const research = await researchIdea(problem);

  onStage?.("generating");
  const result = await callAIProxy({
    provider: "groq",
    kind: "idea",
    payload: {
      model: "openai/gpt-oss-120b",
      response_format: { type: "json_object" },
      temperature: 0.8,
      max_tokens: 1400,
      messages: [
        { role: "system", content: systemPrompt(founderContext, research.summary) },
        {
          role: "user",
          content: `Problem: ${problem}\nAdvantage: ${advantage}\n\nGenerate JSON now. Follow the schema exactly.`,
        },
      ],
    },
  });

  const content: string = result?.choices?.[0]?.message?.content ?? "";
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  const jsonSlice = start >= 0 && end > start ? content.slice(start, end + 1) : content;
  const parsed = JSON.parse(jsonSlice) as Partial<RawIdeaModel>;

  const raw: RawIdeaModel = {
    title: parsed.title?.trim() || "Untitled idea",
    hook: parsed.hook?.trim() || "",
    descriptionPoints: parsed.descriptionPoints?.length ? parsed.descriptionPoints : [],
    monetization: parsed.monetization?.length ? parsed.monetization : [],
    actions: parsed.actions?.length ? parsed.actions : [],
    platforms: parsed.platforms?.length ? parsed.platforms : [],
    tags: parsed.tags?.length ? parsed.tags : [],
    marketDemand: clampScore(parsed.marketDemand),
    profitPotential: clampScore(parsed.profitPotential),
    feasibility: clampScore(parsed.feasibility),
    nextStep: parsed.nextStep?.trim() || (parsed.actions?.[0] ?? "Start today."),
    buildabilityVerdict: parsed.buildabilityVerdict === "reframed" ? "reframed" : "buildable",
    buildabilityNote: parsed.buildabilityNote?.trim() || "Builds as a single-page web app — no backend, no native install required.",
  };
  return { raw, researchSources: research.sources };
}

function clampScore(n: unknown): number {
  const v = typeof n === "number" && Number.isFinite(n) ? n : 50;
  return Math.max(0, Math.min(100, Math.round(v)));
}

/** Generates a scored idea via the shared ai-proxy pipeline. Does a real,
 *  live web-research pass first (see researchIdea) and grounds the idea in
 *  it — pass onStage to reflect "researching" vs "generating" in the UI,
 *  since this is now two sequential model calls instead of one. */
export async function generateIdea(
  problem: string,
  advantage: string,
  founderContext = "",
  onStage?: (stage: "researching" | "generating") => void,
): Promise<IdeaContent> {
  const { raw, researchSources } = await generateRawIdea(problem.trim(), advantage.trim(), founderContext, onStage);
  return {
    title: raw.title,
    tagline: raw.hook,
    problem: problem.trim(),
    advantage: advantage.trim(),
    ideaDescription: raw.descriptionPoints.join(" "),
    monetization: raw.monetization,
    actions: raw.actions,
    platforms: raw.platforms,
    tags: raw.tags,
    score: raw.marketDemand,
    monetizationPotential: raw.profitPotential,
    potential: raw.feasibility,
    nextStep: raw.nextStep,
    isPatentSafe: true,
    buildabilityVerdict: raw.buildabilityVerdict,
    buildabilityNote: raw.buildabilityNote,
    researchSources,
  };
}

/** Saves a new idea, end-to-end encrypted with the account's DEK. */
export async function saveIdea(userId: string, dek: CryptoKey, content: IdeaContent): Promise<string> {
  const enc = await encryptContent(dek, JSON.stringify(content));
  const styleSeed = Math.floor(Math.random() * 1_000_000_000);

  const { data, error } = await supabase
    .from("ideas")
    .insert({
      user_id: userId,
      style_seed: styleSeed,
      is_favorite: false,
      enc,
    })
    .select("id")
    .single();

  if (error) throw error;
  return data.id as string;
}

/** Re-encrypts and saves changes to an existing idea (e.g. a chat-applied edit). */
export async function updateIdea(dek: CryptoKey, ideaId: string, content: IdeaContent): Promise<void> {
  const enc = await encryptContent(dek, JSON.stringify(content));
  const { error } = await supabase
    .from("ideas")
    .update({ enc, updated_at: new Date().toISOString() })
    .eq("id", ideaId);
  if (error) throw error;
}

/** Loads and decrypts a single idea by id. */
export async function getIdea(userId: string, dek: CryptoKey, ideaId: string): Promise<StoredIdea | null> {
  const all = await loadIdeas(userId, dek);
  return all.find((i) => i.id === ideaId) ?? null;
}

/** Toggles the favorite flag — mirrors IdeaStore.toggleFavorite(_:) on iOS. */
export async function toggleFavorite(ideaId: string, next: boolean): Promise<void> {
  const { error } = await supabase.from("ideas").update({ is_favorite: next }).eq("id", ideaId);
  if (error) throw error;
}

/** Sets this idea's server-authoritative checkout price — the ONLY value
 *  create-app-checkout ever charges, never anything the generated app's own
 *  client-side JS could claim. Pass priceCents=null to take checkout
 *  offline for this idea (e.g. the founder isn't ready to sell yet). Plain
 *  columns, no DEK needed — RLS (user_id = auth.uid()) is the only guard,
 *  same as liveUrl/isFavorite. */
export async function setIdeaPrice(
  ideaId: string,
  priceCents: number | null,
  priceCurrency: string,
  productName: string | null,
): Promise<void> {
  const { error } = await supabase
    .from("ideas")
    .update({ price_cents: priceCents, price_currency: priceCurrency || "usd", product_name: productName })
    .eq("id", ideaId);
  if (error) throw error;
}

/** Deletes a single idea — mirrors HistoryView's swipe-to-delete. */
export async function deleteIdea(ideaId: string): Promise<void> {
  const { error } = await supabase.from("ideas").delete().eq("id", ideaId);
  if (error) throw error;
}

/** Deletes every idea for this account — mirrors HistoryView's "Delete all". */
export async function deleteAllIdeas(userId: string): Promise<void> {
  const { error } = await supabase.from("ideas").delete().eq("user_id", userId);
  if (error) throw error;
}

/** Loads and decrypts every idea belonging to the signed-in user, newest first. */
export async function loadIdeas(userId: string, dek: CryptoKey): Promise<StoredIdea[]> {
  const { data, error } = await supabase
    .from("ideas")
    .select("id, is_favorite, enc, created_at, updated_at, style_seed, live_url, price_cents, price_currency, product_name")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw error;

  const out: StoredIdea[] = [];
  for (const row of data ?? []) {
    if (!row.enc) continue;
    try {
      const json = await decryptContent(dek, row.enc);
      const content = JSON.parse(json) as IdeaContent;
      out.push({
        ...content,
        id: row.id,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        isFavorite: row.is_favorite,
        styleSeed: typeof row.style_seed === "number" && row.style_seed !== 0 ? row.style_seed : hashSeed(row.id),
        liveUrl: row.live_url ?? null,
        priceCents: row.price_cents ?? null,
        priceCurrency: row.price_currency ?? "usd",
        productName: row.product_name ?? null,
      });
    } catch {
      // Skip rows that fail to decrypt (e.g. wrong/legacy key) rather than
      // breaking the whole list for one bad row.
    }
  }
  return out;
}
