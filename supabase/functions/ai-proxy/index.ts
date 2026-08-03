// ============================================================================
//  Romiia — ai-proxy Edge Function
//  The ONLY place the real provider keys live. The iOS app calls this with the
//  logged-in user's Supabase JWT; the function authenticates the user, meters
//  free-tier usage (consume_credit), then forwards to Groq / OpenAI / fal / HF
//  using secrets held server-side. No provider key ever ships in the app.
//
//  Deploy:  supabase functions deploy ai-proxy
//  Secrets: supabase secrets set GROQ_API_KEY=... OPENAI_API_KEY=... \
//                                FAL_KEY=... HF_API_TOKEN=...
// ============================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY") ?? "";
const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY") ?? "";
const FAL_KEY = Deno.env.get("FAL_KEY") ?? "";
const HF_API_TOKEN = Deno.env.get("HF_API_TOKEN") ?? "";
const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const ANTHROPIC_DEFAULT_MODEL = "claude-haiku-4-5-20251001";
const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY") ?? "";
const GEMINI_DEFAULT_MODEL = "gemini-2.5-flash";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

// Which action kinds are metered on the free tier. `kind` from the client maps
// to a per-day cap in the consume_credit() SQL function.
const METERED = new Set(["idea", "build", "image", "chat", "validate"]);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return json({ error: "unauthorized" }, 401);

  const supa = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { persistSession: false },
  });

  const { data: userData, error: userErr } = await supa.auth.getUser(jwt);
  if (userErr || !userData?.user) return json({ error: "unauthorized" }, 401);

  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }

  const provider: string = payload?.provider ?? "groq";
  const kind: string = payload?.kind ?? "chat";
  const body = payload?.payload ?? {};
  const model: string = payload?.model ?? "";

  // ---- Live price grounding (best-effort, never metered) --------------------
  // The client sends a small list of public pricing pages; we fetch them
  // server-side (no CORS/JS limits), strip tags, and pull out $-amounts so the
  // cost estimate can be grounded in real, current prices instead of guesses.
  if (payload?.action === "prices") {
    const targets: Array<{ label: string; url: string }> = Array.isArray(payload?.targets)
      ? payload.targets.slice(0, 6)
      : [];
    const out: Array<{ label: string; prices: string[]; source: string }> = [];
    await Promise.all(
      targets.map(async (t) => {
        try {
          if (!/^https:\/\//i.test(t.url)) return;
          const r = await fetch(t.url, {
            headers: { "User-Agent": "Mozilla/5.0 (compatible; RomiiaBot/1.0)" },
            signal: AbortSignal.timeout(6000),
          });
          if (!r.ok) return;
          const html = await r.text();
          const text = html
            .replace(/<script[\s\S]*?<\/script>/gi, " ")
            .replace(/<style[\s\S]*?<\/style>/gi, " ")
            .replace(/<[^>]+>/g, " ");
          const matches = Array.from(
            text.matchAll(/(?:US)?\$\s?\d[\d,]*(?:\.\d{1,2})?(?:\s?\/\s?(?:mo|month|yr|year|user))?/gi),
          ).map((m) => m[0].replace(/\s+/g, " ").trim());
          const uniq = [...new Set(matches)].filter((p) => p.length <= 24).slice(0, 8);
          if (uniq.length) out.push({ label: t.label, prices: uniq, source: t.url });
        } catch {
          /* skip this source */
        }
      }),
    );
    return json({ prices: out, fetchedAt: new Date().toISOString() });
  }

  // ---- Meter free-tier usage (authoritative, server-side) ------------------
  if (METERED.has(kind)) {
    const { data: credit, error: creditErr } = await supa.rpc("consume_credit", {
      p_kind: kind,
    });
    if (creditErr) return json({ error: "meter_failed", detail: creditErr.message }, 500);
    if (!credit?.allowed) {
      // 402 => client shows the paywall.
      return json({ error: "limit_reached", ...credit }, 402);
    }
  }

  // ---- Anthropic (Claude) for high-quality build generation ----------------
  // Accepts the same OpenAI-style body the client sends, translates it to the
  // Anthropic Messages API, and translates the response back to OpenAI shape so
  // the client parses it unchanged. Falls back to Groq if no Anthropic key is set,
  // so the app keeps working before/without the key.
  if (provider === "anthropic") {
    const src: any = body ?? {};
    const msgs: any[] = Array.isArray(src.messages) ? src.messages : [];
    const enc = new TextEncoder();

    // We reply with a STREAMED ndjson body. Each line is one JSON event:
    //   {"t":"delta","v":"...text..."}  incremental text as Claude writes it
    //   {"t":"error","v":"..."}         fatal error (client throws / falls back)
    //   {"t":"done"}                    end of stream
    //   {"t":"ping"}                    keep-alive / forces early header flush
    // Returning the stream immediately flushes response headers within the host's
    // 150s "initial response" window, then the body streams for the full ~400s
    // wall-clock budget — so big premium Claude pages are never cut off.
    const streamHeaders = {
      ...CORS,
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache",
      "X-Accel-Buffering": "no",
    };

    // No Anthropic key configured → fall back to Groq, but still deliver it over the
    // same streamed protocol so the client has a single code path.
    if (!ANTHROPIC_API_KEY) {
      const stream = new ReadableStream({
        async start(ctrl) {
          const send = (o: unknown) => ctrl.enqueue(enc.encode(JSON.stringify(o) + "\n"));
          send({ t: "ping" });
          try {
            const gr = await fetch("https://api.groq.com/openai/v1/chat/completions", {
              method: "POST",
              headers: { "Content-Type": "application/json", "Authorization": `Bearer ${GROQ_API_KEY}` },
              body: JSON.stringify({ ...src, model: "openai/gpt-oss-120b" }),
            });
            const gj = await gr.json().catch(() => null);
            const gc = gj?.choices?.[0]?.message?.content ?? "";
            if (gc) send({ t: "delta", v: gc });
            else send({ t: "error", v: "groq fallback returned empty" });
          } catch (e) {
            send({ t: "error", v: String(e) });
          }
          send({ t: "done" });
          ctrl.close();
        },
      });
      return new Response(stream, { status: 200, headers: streamHeaders });
    }

    const systemText = msgs.filter((m) => m.role === "system").map((m) => String(m.content ?? "")).join("\n\n");
    const convo = msgs.filter((m) => m.role !== "system")
      .map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content ?? "") }));
    const aModel = (typeof model === "string" && model.startsWith("claude")) ? model : ANTHROPIC_DEFAULT_MODEL;
    const aBody: any = {
      model: aModel,
      // Ceiling bumped 16000 -> 24000 -> 32000 for the landing-page/mini-app
      // generator (src/lib/landingPage.ts): it now produces a full
      // hash-routed multi-view app (router + state + validation + simulated
      // checkout), which is a meaningfully bigger document than a single
      // scrolling page. Keep this in sync with the client's own max_tokens —
      // this Math.min silently overrides whatever the client asks for, so a
      // client-side bump alone (as happened once) does nothing until this
      // number is raised too and the function is redeployed.
      max_tokens: Math.min(Number(src.max_tokens ?? 8000), 32000),
      messages: convo.length ? convo : [{ role: "user", content: "Hello" }],
      stream: true,
    };
    // Current Claude models (haiku-4.5 / sonnet-5 / opus-4.8) REJECT `temperature`.
    // Only send it for genuinely old models (claude-3 / claude-2).
    const legacyTemp = /claude-3|claude-2/.test(aModel);
    if (legacyTemp && typeof src.temperature === "number") aBody.temperature = src.temperature;
    if (systemText) aBody.system = systemText;

    const stream = new ReadableStream({
      async start(ctrl) {
        const send = (o: unknown) => ctrl.enqueue(enc.encode(JSON.stringify(o) + "\n"));
        send({ t: "ping" }); // flush headers immediately so the host marks us "responded"
        try {
          const ar = await fetch("https://api.anthropic.com/v1/messages", {
            method: "POST",
            headers: {
              "content-type": "application/json",
              "x-api-key": ANTHROPIC_API_KEY,
              "anthropic-version": "2023-06-01",
            },
            body: JSON.stringify(aBody),
          });
          if (!ar.ok || !ar.body) {
            const errText = ar.body ? await ar.text() : "no response body";
            send({ t: "error", v: `anthropic ${ar.status}: ${errText.slice(0, 300)}` });
            send({ t: "done" });
            ctrl.close();
            return;
          }
          const reader = ar.body.getReader();
          const dec = new TextDecoder();
          let buf = "";
          let any = false;
          let stopReason = "";
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });
            let nl: number;
            while ((nl = buf.indexOf("\n")) >= 0) {
              const line = buf.slice(0, nl).trim();
              buf = buf.slice(nl + 1);
              if (!line.startsWith("data:")) continue;
              const payload = line.slice(5).trim();
              if (!payload || payload === "[DONE]") continue;
              try {
                const evt = JSON.parse(payload);
                if (evt.type === "content_block_delta" && evt.delta?.type === "text_delta") {
                  const t = evt.delta.text || "";
                  if (t) { any = true; send({ t: "delta", v: t }); }
                } else if (evt.type === "message_delta" && evt.delta?.stop_reason) {
                  stopReason = evt.delta.stop_reason;
                } else if (evt.type === "error") {
                  send({ t: "error", v: JSON.stringify(evt.error ?? evt) });
                }
              } catch { /* ignore partial/non-JSON keepalive lines */ }
            }
          }
          if (!any) {
            send({ t: "error", v: `claude returned no text (stop_reason:${stopReason || "?"})` });
          } else if (!stopReason) {
            // The upstream stream ended (reader.read() returned done:true)
            // WITHOUT Claude ever sending its own terminal stop_reason —
            // that's not a normal finish, it means something outside the
            // model cut the connection mid-generation, almost always this
            // Edge Function worker hitting Supabase's wall-clock limit
            // (150s Free plan / 400s paid — see
            // https://supabase.com/docs/guides/functions/limits, and
            // defaultTimeoutMs() in src/lib/aiProxy.ts). Previously this
            // silently returned the partial text as if it were a complete,
            // successful response — landingPage.ts's retry/repair logic had
            // no way to tell a genuinely truncated generation apart from a
            // short-but-complete one. Surfacing it explicitly means the
            // client's isComplete()-driven retry (and, for "build" calls,
            // its stricter/leaner second attempt) fires for the right
            // reason instead of relying solely on downstream JS-parse
            // validation to notice something's wrong.
            send({ t: "error", v: "stream ended before Claude finished (no stop_reason) — likely hit the platform's wall-clock limit mid-generation" });
          }
        } catch (e) {
          send({ t: "error", v: String(e) });
        }
        send({ t: "done" });
        ctrl.close();
      },
    });
    return new Response(stream, { status: 200, headers: streamHeaders });
  }

  // ---- Google Gemini (FREE tier) for higher-quality build generation -------
  // Same OpenAI-style body in, OpenAI-style out. Falls back to Groq if no key.
  if (provider === "gemini") {
    try {
      const src: any = body ?? {};
      const msgs: any[] = Array.isArray(src.messages) ? src.messages : [];

      if (!GEMINI_API_KEY) {
        const gr = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${GROQ_API_KEY}` },
          body: JSON.stringify({ ...src, model: "openai/gpt-oss-120b" }),
        });
        const gtext = await gr.text();
        return new Response(gtext, { status: gr.status, headers: { ...CORS, "Content-Type": "application/json" } });
      }

      const systemText = msgs.filter((m) => m.role === "system").map((m) => String(m.content ?? "")).join("\n\n");
      const contents = msgs.filter((m) => m.role !== "system").map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: String(m.content ?? "") }],
      }));
      const gModel = (typeof model === "string" && model.startsWith("gemini")) ? model : GEMINI_DEFAULT_MODEL;
      const baseGenConfig: any = {
        maxOutputTokens: Math.min(Number(src.max_tokens ?? 8000), 32000),
        temperature: typeof src.temperature === "number" ? src.temperature : 0.7,
      };

      // Try WITH thinking disabled first (faster). If that request is rejected
      // (some model/API-version combos 400 on thinkingConfig), retry WITHOUT it so
      // a config incompatibility never forces a Groq fallback. Also fall back model
      // id gemini-2.5-flash -> gemini-2.0-flash if the model itself is unknown.
      async function callGemini(useThinking: boolean, modelId: string) {
        const genCfg = useThinking
          ? { ...baseGenConfig, thinkingConfig: { thinkingBudget: 0 } }
          : { ...baseGenConfig };
        const gBody: any = {
          contents: contents.length ? contents : [{ role: "user", parts: [{ text: "Hello" }] }],
          generationConfig: genCfg,
        };
        if (systemText) gBody.system_instruction = { parts: [{ text: systemText }] };
        const r = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${GEMINI_API_KEY}`,
          { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(gBody) },
        );
        return { r, text: await r.text() };
      }

      let attempt = await callGemini(true, gModel);
      if (!attempt.r.ok && attempt.r.status >= 400 && attempt.r.status < 500) {
        // Retry without thinkingConfig (most common 400 cause).
        attempt = await callGemini(false, gModel);
      }
      if (!attempt.r.ok && (attempt.r.status === 404 || attempt.r.status === 400)) {
        // Model id may be unavailable on this key/tier → try a widely-available one.
        attempt = await callGemini(false, "gemini-2.0-flash");
      }
      const gr = attempt.r;
      const gtext = attempt.text;
      if (!gr.ok) {
        return new Response(gtext, { status: gr.status, headers: { ...CORS, "Content-Type": "application/json" } });
      }
      let content = "";
      try {
        const obj = JSON.parse(gtext);
        const parts = obj?.candidates?.[0]?.content?.parts ?? [];
        content = parts.map((p: any) => p?.text ?? "").join("");
      } catch { content = ""; }
      const openaiShape = { choices: [{ message: { role: "assistant", content } }] };
      return new Response(JSON.stringify(openaiShape), { status: 200, headers: { ...CORS, "Content-Type": "application/json" } });
    } catch (e) {
      return json({ error: "gemini_failed", detail: String(e) }, 502);
    }
  }

  // ---- Forward to the provider with the secret key -------------------------
  try {
    let url = "";
    const headers: Record<string, string> = { "Content-Type": "application/json" };

    switch (provider) {
      case "groq":
        url = "https://api.groq.com/openai/v1/chat/completions";
        headers["Authorization"] = `Bearer ${GROQ_API_KEY}`;
        break;
      case "openai":
        url = payload?.path === "images"
          ? "https://api.openai.com/v1/images/generations"
          : "https://api.openai.com/v1/chat/completions";
        headers["Authorization"] = `Bearer ${OPENAI_API_KEY}`;
        break;
      case "fal":
        url = payload?.path || "https://fal.run/fal-ai/flux/dev";
        headers["Authorization"] = `Key ${FAL_KEY}`;
        break;
      case "hf":
        url = `https://api-inference.huggingface.co/models/${model}`;
        headers["Authorization"] = `Bearer ${HF_API_TOKEN}`;
        break;
      default:
        return json({ error: "unknown_provider" }, 400);
    }

    const upstream = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: {
        ...CORS,
        "Content-Type": upstream.headers.get("Content-Type") ?? "application/json",
      },
    });
  } catch (e) {
    return json({ error: "upstream_failed", detail: String(e) }, 502);
  }
});
