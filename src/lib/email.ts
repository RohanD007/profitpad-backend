import { supabase } from "./supabaseClient";

const SEND_WELCOME_URL = "https://tlimxxzfirkmxwnbwxrm.supabase.co/functions/v1/send-welcome-emails";

/** Sends a short welcome email, on the founder's behalf, to anyone who
 *  submitted their email through this idea's generated app since the last
 *  run (see capture-lead + the EMAIL CAPTURE requirement in
 *  landingPage.ts). Never throws — the Agent treats this as best-effort,
 *  same spirit as its other steps: a config/network hiccup here shouldn't
 *  block whatever else the run accomplished. */
export async function sendWelcomeEmails(ideaId: string, ideaTitle: string): Promise<{ sent: number; failed: number }> {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) return { sent: 0, failed: 0 };

    const res = await fetch(SEND_WELCOME_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ ideaId, ideaTitle }),
    });
    if (!res.ok) return { sent: 0, failed: 0 };
    const body = await res.json().catch(() => ({}));
    return { sent: Number(body?.sent ?? 0), failed: Number(body?.failed ?? 0) };
  } catch {
    return { sent: 0, failed: 0 };
  }
}
