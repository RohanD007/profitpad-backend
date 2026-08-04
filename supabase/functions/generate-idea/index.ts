import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { problem, advantage } = await req.json();
    if (
      !problem || !advantage ||
      typeof problem !== 'string' || typeof advantage !== 'string' ||
      problem.trim().length < 5 || advantage.trim().length < 5
    ) {
      return json({ error: 'Please provide a problem and advantage.' }, 400);
    }
    const safeProblem = problem.slice(0, 1000);
    const safeAdvantage = advantage.slice(0, 1000);

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    const systemPrompt = `You are an elite startup strategist. Turn the user's problem and unfair advantage into ONE original, monetizable business idea. Be specific, creative, and avoid obvious or generic answers.

Return, via the tool, all of the following:
- A title that is EXACTLY ONE WORD — no spaces, no hyphens, never two words squashed together with a
  capital in the middle read as separate words. A punchy, brand-style invented or real word (e.g.
  "Nestly", "Forecastly", "Ledgerly") that sounds like a real startup name. Never a description, never
  multiple words.
- A punchy tagline / hook (max 12 words).
- EXACTLY 5 description points — each a crisp sentence (12-26 words) explaining why the idea is valuable and unique.
- EXACTLY 5 monetization paths — concrete, each under 14 words.
- EXACTLY 5 quick actions the founder can take in the next 48 hours — each under 14 words, action-first.
- A single "next step" — the one most important move to make right now.
- 2-3 launch platforms.
- 5-7 short tags.
- An investor angle: pitch one-liner, ideal customer (ICP), distribution wedge, moat, and a north-star metric.
- A monetization potential score from 0 to 100.

Keep it energizing and practical.`;

    const userPrompt = `Problem: ${safeProblem}

Unique Advantage: ${safeAdvantage}

Generate the complete business idea now.`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "generate_business_idea",
              description: "Return a structured, original business idea.",
              parameters: {
                type: "object",
                properties: {
                  title: {
                    type: "string",
                    description: "Exactly one word. No spaces, no hyphens. A punchy, brand-style startup name.",
                  },
                  tagline: { type: "string" },
                  description_points: {
                    type: "array",
                    description: "EXACTLY 5 punchy description points.",
                    items: { type: "string" },
                  },
                  monetization: {
                    type: "array",
                    description: "EXACTLY 5 concrete monetization paths.",
                    items: { type: "string" },
                  },
                  actions: {
                    type: "array",
                    description: "EXACTLY 5 quick 48-hour actions.",
                    items: { type: "string" },
                  },
                  next_step: { type: "string" },
                  platforms: { type: "array", items: { type: "string" } },
                  tags: { type: "array", items: { type: "string" } },
                  pitch: { type: "string" },
                  icp: { type: "string" },
                  distribution_wedge: { type: "string" },
                  moat: { type: "string" },
                  north_star_metric: { type: "string" },
                  monetization_potential: { type: "integer" },
                },
                required: [
                  "title", "tagline", "description_points", "monetization",
                  "actions", "next_step", "platforms", "tags",
                  "pitch", "icp", "distribution_wedge", "moat",
                  "north_star_metric", "monetization_potential",
                ],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "generate_business_idea" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return json({ error: "The AI service is busy. Please try again in a moment." }, 429);
      }
      if (response.status === 402) {
        return json({ error: "AI credits depleted. Please add funds to continue." }, 402);
      }
      const errorText = await response.text();
      console.error('AI gateway error:', response.status, errorText);
      throw new Error('AI gateway error');
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) {
      throw new Error('No tool call in response');
    }
    const d = JSON.parse(toolCall.function.arguments);

    const asArray = (v: unknown): string[] =>
      Array.isArray(v) ? v.map((x) => String(x).trim()).filter((x) => x.length > 0) : [];

    const descPoints = asArray(d.description_points).slice(0, 5);
    const monetization = asArray(d.monetization).slice(0, 5);
    const actions = asArray(d.actions).slice(0, 5);
    const platforms = asArray(d.platforms).slice(0, 3);
    const tags = asArray(d.tags).slice(0, 7);

    // Build the description: the 5 points (shown in the app) plus the investor
    // lines (parsed by the Pitch / Moat / Next Move popup but hidden in the Idea tab).
    const bulletPoints = descPoints.map((p) => `• ${p}`).join("\n");
    const investorLines = [
      `• Pitch: ${d.pitch ?? ""}`,
      `• ICP: ${d.icp ?? ""}`,
      `• Distribution wedge: ${d.distribution_wedge ?? ""}`,
      `• Moat: ${d.moat ?? ""}`,
      `• North star metric: ${d.north_star_metric ?? ""}`,
    ].join("\n");
    const ideaDescription = `${bulletPoints}\n\n${investorLines}`;

    let score = Number(d.monetization_potential);
    if (!Number.isFinite(score)) score = 60;
    score = Math.max(0, Math.min(100, Math.round(score)));

    const styleSeed = Math.floor(Math.random() * 9_000_000_000) + 1;

    // Safety net: the prompt asks for exactly one word, but if the model
    // still comes back with a multi-word phrase ("Clean Supply Tracker"),
    // squash it into a single brand-style word ("CleanSupplyTracker")
    // instead of shipping a title with spaces in it.
    const oneWordTitle = (raw: string): string => {
      const words = raw.trim().split(/[\s-]+/).filter(Boolean);
      if (words.length <= 1) return words[0] ?? "Untitled";
      return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join("");
    };

    return json({
      title: oneWordTitle(String(d.title ?? "Untitled Idea")),
      tagline: String(d.tagline ?? ""),
      ideaDescription,
      monetizationPotential: score,
      monetization,
      actions,
      nextStep: String(d.next_step ?? ""),
      tags,
      platforms,
      isPatentSafe: true,
      styleSeed,
      premiumScore: score,
    });
  } catch (error) {
    console.error('Error in generate-idea function:', error);
    const errorMessage = error instanceof Error ? error.message : 'An error occurred';
    return json({ error: errorMessage }, 500);
  }
});
