// ============================================================================
//  Romiia — hatchable-deploy Edge Function
//
//  Deploys a generated idea's app to the FOUNDER'S OWN Hatchable account
//  (hatchable.com) — a free AI-app-hosting platform — so they get a real,
//  shareable *.hatchable.site URL without leaving Romiia.
//
//  Deliberately per-founder, not a shared Romiia-owned Hatchable account:
//  Hatchable is designed around one human's own account (their own AI client
//  connects to it), and a shared account would hit Hatchable's real limits
//  fast (20 create_project calls/day across ALL of Romiia's users). Each
//  founder connects their own free Hatchable account once (pastes an API
//  token from hatchable.com/console/settings/api-keys into Account Settings)
//  and deploys under their own quota instead.
//
//  ONE HATCHABLE PROJECT PER IDEA, not per account: the token (one per
//  founder) lives on `profiles.hatchable_token`, but the project id / slug /
//  live url live on the *idea's own row* in `ideas` (hatchable_project_id,
//  hatchable_slug, live_url). Re-deploying the same idea reuses its project;
//  deploying a different idea creates a separate project instead of
//  overwriting the first idea's live site. This is the fix for the earlier
//  design, which reused a single project across every idea in an account —
//  each new idea's deploy would have silently replaced the previous idea's
//  live app.
//
//  Speaks the Hatchable MCP server directly (https://hatchable.com/mcp,
//  Streamable HTTP transport, JSON-RPC 2.0) since Hatchable doesn't expose a
//  separate plain REST API — MCP tool calls ARE the API.
//
//  Field-name parsing below (project_id/slug from create_project; url/
//  is_draft from deploy) IS verified against a real live deploy — a test
//  project (romiia-pawstop) was created, written to, and deployed through
//  Hatchable's own MCP client in a Claude chat with this exact account
//  connected, and the response shapes matched what's parsed here exactly.
//  Also confirmed live: a single public/index.html with zero extra scaffold
//  files (no hatchable.toml, no package.json) deploys cleanly with zero
//  warnings — matches this function's write_files call exactly.
//
//  NOT yet verified: the raw JSON-RPC wire envelope this file hand-rolls
//  (initialize -> notifications/initialized -> tools/call, session-id
//  header, SSE-vs-plain-JSON response handling) — the live test above went
//  through Hatchable's own MCP client, a different implementation of the
//  same protocol, not this one. This function's actual first real run
//  still needs testing end-to-end (deploy it, connect a real token in
//  Account Settings, click "Deploy with a free domain") to confirm the
//  low-level transport code works, even though the data shapes it expects
//  are now known-correct.
//
//  Deploy:  supabase functions deploy hatchable-deploy
//  Run once first: supabase_hatchable_setup.sql (adds the needed columns)
// ============================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const HATCHABLE_MCP_URL = "https://hatchable.com/mcp";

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

// ---------------------------------------------------------------------------
// Minimal MCP-over-Streamable-HTTP client: JSON-RPC 2.0 requests to a single
// POST endpoint. The server may answer with a plain JSON body or an SSE
// stream (text/event-stream) — handle both. Session id (if the server sends
// one) is captured after `initialize` and reused on every later call.
// ---------------------------------------------------------------------------
class McpError extends Error {}

class HatchableClient {
  private token: string;
  private sessionId: string | null = null;
  private nextId = 1;

  constructor(token: string) {
    this.token = token;
  }

  private async raw(body: unknown): Promise<any> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "Accept": "application/json, text/event-stream",
      "Authorization": `Bearer ${this.token}`,
    };
    if (this.sessionId) headers["Mcp-Session-Id"] = this.sessionId;

    const res = await fetch(HATCHABLE_MCP_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    const sid = res.headers.get("Mcp-Session-Id");
    if (sid) this.sessionId = sid;

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new McpError(`Hatchable returned ${res.status}: ${text.slice(0, 400)}`);
    }

    // Notifications (no "id") get a 202/empty response — nothing to parse.
    if (res.status === 202) return null;

    const contentType = res.headers.get("content-type") ?? "";
    const text = await res.text();
    if (!text) return null;

    if (contentType.includes("event-stream")) {
      // SSE: take the LAST "data: {...}" line — the final JSON-RPC response
      // for this request (earlier lines, if any, are typically progress).
      let last: any = null;
      for (const line of text.split("\n")) {
        const t = line.trim();
        if (!t.startsWith("data:")) continue;
        const payload = t.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try { last = JSON.parse(payload); } catch { /* ignore keepalive/partial */ }
      }
      return last;
    }

    try {
      return JSON.parse(text);
    } catch {
      throw new McpError(`Hatchable returned non-JSON response: ${text.slice(0, 400)}`);
    }
  }

  private async call(method: string, params?: unknown): Promise<any> {
    const id = this.nextId++;
    const resp = await this.raw({ jsonrpc: "2.0", id, method, params });
    if (resp?.error) {
      throw new McpError(resp.error.message ?? JSON.stringify(resp.error));
    }
    return resp?.result;
  }

  private async notify(method: string, params?: unknown): Promise<void> {
    await this.raw({ jsonrpc: "2.0", method, params });
  }

  async initialize(): Promise<void> {
    await this.call("initialize", {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "romiia", version: "1.0" },
    });
    await this.notify("notifications/initialized");
  }

  /** Calls an MCP tool and returns its result, unwrapped as best-effort:
   *  prefers `structuredContent` (if the tool declares an output schema),
   *  falls back to JSON-parsing the first text content block, falls back to
   *  the raw text itself. Throws on `isError: true`. */
  async callTool(name: string, args: Record<string, unknown>): Promise<any> {
    const result = await this.call("tools/call", { name, arguments: args });
    if (!result) throw new McpError(`Hatchable tool "${name}" returned no result.`);

    const textBlocks: string[] = Array.isArray(result.content)
      ? result.content.filter((c: any) => c?.type === "text").map((c: any) => String(c.text ?? ""))
      : [];
    const rawText = textBlocks.join("\n");

    if (result.isError) {
      throw new McpError(`Hatchable tool "${name}" failed: ${rawText || "unknown error"}`);
    }

    if (result.structuredContent) return result.structuredContent;
    if (rawText) {
      try { return JSON.parse(rawText); } catch { return { text: rawText }; }
    }
    return result;
  }
}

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
  const userId = userData.user.id;

  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }

  const html: string = String(payload?.html ?? "");
  const ideaTitle: string = String(payload?.ideaTitle ?? "Untitled idea");
  const ideaId: string = String(payload?.ideaId ?? "");
  if (!html || html.length < 50) return json({ error: "missing_html" }, 400);
  if (!ideaId) return json({ error: "missing_idea_id" }, 400);

  const { data: profile, error: profileErr } = await supa
    .from("profiles")
    .select("hatchable_token")
    .eq("id", userId)
    .single();

  if (profileErr || !profile) return json({ error: "profile_not_found" }, 404);
  const token: string | null = profile.hatchable_token;
  if (!token) {
    return json({
      error: "not_connected",
      message: "Connect your Hatchable account in Account Settings first (it's free — hatchable.com/console/signup).",
    }, 400);
  }

  // RLS on `ideas` already scopes rows to `user_id = auth.uid()` (same
  // boundary saveIdea/updateIdea/toggleFavorite rely on) — the explicit
  // .eq("user_id", userId) below is defense-in-depth, not the real guard.
  const { data: ideaRow, error: ideaErr } = await supa
    .from("ideas")
    .select("id, hatchable_project_id, hatchable_slug")
    .eq("id", ideaId)
    .eq("user_id", userId)
    .single();

  if (ideaErr || !ideaRow) return json({ error: "idea_not_found" }, 404);

  const client = new HatchableClient(token);

  // Creates a fresh Hatchable project and persists it onto THIS idea's row.
  // Called when the idea has no project yet, OR (via the catch below) when a
  // previously stored project_id for this idea no longer resolves on
  // Hatchable's side (deleted from the console, etc.) — recovering
  // automatically instead of leaving the founder stuck on a dead project_id.
  async function createProject(): Promise<{ projectId: string; slug: string | null }> {
    const created = await client.callTool("create_project", {
      // Named after the idea (not the account) now that it's one project per
      // idea — short id suffix keeps it unique without leaking the full id.
      name: `romiia-${ideaId.slice(0, 8)}`,
    });
    // Verified live against a real deploy: create_project returns
    // project_id/slug, but NEVER a live url (the project is an empty shell
    // until the first deploy) — so no url is read or stored here.
    const projectId: string | null = created?.project_id ?? created?.projectId ?? created?.id ?? null;
    const slug: string | null = created?.slug ?? created?.project_slug ?? null;

    if (!projectId) {
      throw new McpError(
        `Hatchable didn't return a project id from create_project (raw: ${JSON.stringify(created).slice(0, 300)}).`,
      );
    }

    await supa.from("ideas").update({
      hatchable_project_id: projectId,
      hatchable_slug: slug,
    }).eq("id", ideaId);

    return { projectId, slug };
  }

  try {
    await client.initialize();

    let projectId: string | null = ideaRow.hatchable_project_id ?? null;
    let slug: string | null = ideaRow.hatchable_slug ?? null;
    let recoveredFromStaleProject = false;

    if (!projectId) {
      const created = await createProject();
      projectId = created.projectId;
      slug = created.slug;
    }

    let deployed: any;
    try {
      await client.callTool("write_files", {
        project_id: projectId,
        files: [{ path: "public/index.html", content: html }],
      });

      deployed = await client.callTool("deploy", {
        project_id: projectId,
        intent: `Deploy "${ideaTitle}" from Romiia`,
        summary: `Auto-deployed the generated app for "${ideaTitle}" from Romiia.`,
      });
    } catch (innerErr) {
      // Only recover automatically for a REUSED project (never on a project
      // we just created above — that failure is a real error, not staleness)
      // and only for an error that looks like the project no longer exists,
      // not e.g. a validation error we'd just hit again on a fresh project.
      const msg = innerErr instanceof Error ? innerErr.message : String(innerErr);
      const looksStale = /not found|does not exist|no such project|unknown project/i.test(msg);
      if (!recoveredFromStaleProject && looksStale && ideaRow.hatchable_project_id) {
        recoveredFromStaleProject = true;
        const created = await createProject();
        projectId = created.projectId;
        slug = created.slug;
        await client.callTool("write_files", {
          project_id: projectId,
          files: [{ path: "public/index.html", content: html }],
        });
        deployed = await client.callTool("deploy", {
          project_id: projectId,
          intent: `Deploy "${ideaTitle}" from Romiia`,
          summary: `Auto-deployed the generated app for "${ideaTitle}" from Romiia (previous project was no longer found, created a new one).`,
        });
      } else {
        throw innerErr;
      }
    }

    const liveUrl: string | null =
      deployed?.url ?? deployed?.live_url ?? deployed?.preview_url ?? deployed?.draft_url ??
      (slug ? `https://${slug}.hatchable.site` : null);

    if (liveUrl) {
      await supa.from("ideas").update({ live_url: liveUrl }).eq("id", ideaId);
    }

    return json({
      projectId,
      slug,
      url: liveUrl,
      isDraft: Boolean(deployed?.is_draft),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return json({ error: "hatchable_error", message }, 502);
  }
});
