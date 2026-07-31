// Direct port of Services/BuildJourney.swift's milestone list — same 8
// milestones, same ids, same phases, same proof kinds/prompts, verbatim copy.
// "PROOF-BASED momentum. A milestone isn't done because you tapped a box —
// it's done because you supplied a real artifact: a live link (which the app
// actually fetches to confirm it exists), a number, or a written record."
//
// Proofs read/write localStorage instantly (unchanged API — see loadProofs/
// setProof below) but every write also pushes the full per-idea proof map to
// the account's `profiles.build_journey` column, and pullJourney() merges
// that column back on sign-in — so progress logged on one device shows up on
// every other device signed into the same account instead of resetting to
// 0-of-8 on a new browser.
import { supabase } from "./supabaseClient";
import { getSyncUserId } from "./syncContext";

export type ProofKind = "text" | "link" | "number";

export interface Milestone {
  id: string;
  phase: string;
  title: string;
  detail: string;
  icon: string; // lucide key, mapped in the Journey UI
  proof: ProofKind;
  proofPrompt: string;
}

export const PHASES = ["Validate", "Build", "Launch", "Revenue"];

export const MILESTONES: Milestone[] = [
  {
    id: "v1", phase: "Validate", title: "Nail the problem",
    detail: "Write the exact problem in one sentence — and who feels it most.",
    icon: "scope", proof: "text", proofPrompt: "The problem + who has it",
  },
  {
    id: "v2", phase: "Validate", title: "Talk to 5 real people",
    detail: "Have 5 honest conversations with people who have this problem.",
    icon: "message-circle", proof: "text", proofPrompt: "One key thing you learned",
  },
  {
    id: "b1", phase: "Build", title: "Put up a landing page",
    detail: "A simple page that states the promise and captures emails.",
    icon: "globe", proof: "link", proofPrompt: "Paste the live URL",
  },
  {
    id: "b2", phase: "Build", title: "Ship a rough first version",
    detail: "Get the smallest usable version into real hands.",
    icon: "hammer", proof: "link", proofPrompt: "Link to what you shipped",
  },
  {
    id: "l1", phase: "Launch", title: "Post where your users are",
    detail: "Share it in one real community your audience uses.",
    icon: "megaphone", proof: "link", proofPrompt: "Paste the post link",
  },
  {
    id: "l2", phase: "Launch", title: "Get your first 10 users",
    detail: "Ten people who actually try it — not just say they will.",
    icon: "users", proof: "number", proofPrompt: "How many real users?",
  },
  {
    id: "r1", phase: "Revenue", title: "Get your first $",
    detail: "Charge one person, even a little. Money is the only real signal.",
    icon: "dollar-sign", proof: "number", proofPrompt: "Amount earned so far ($)",
  },
  {
    id: "r2", phase: "Revenue", title: "Earn a repeat",
    detail: "Get one customer to come back or renew — a real business.",
    icon: "repeat", proof: "text", proofPrompt: "Who came back, and how?",
  },
];

export function milestone(id: string): Milestone | undefined {
  return MILESTONES.find((m) => m.id === id);
}

export interface Proof {
  value: string;
  verified: boolean;
  date: string; // ISO
}

type ProofMap = Record<string, Proof>; // milestone id -> proof

function key(ideaId: string): string {
  return `romiia_journey_${ideaId}`;
}

export function loadProofs(ideaId: string): ProofMap {
  try {
    const raw = localStorage.getItem(key(ideaId));
    return raw ? (JSON.parse(raw) as ProofMap) : {};
  } catch {
    return {};
  }
}

function saveProofs(ideaId: string, proofs: ProofMap) {
  try {
    localStorage.setItem(key(ideaId), JSON.stringify(proofs));
  } catch {
    // non-fatal
  }
}

/** Same isValid(value:kind:) bar as BuildJourney.swift: text >= 8 chars, link
 *  starts with http and contains a dot, number > 0. */
export function isValidProof(value: string, kind: ProofKind): boolean {
  const v = value.trim();
  switch (kind) {
    case "text":
      return v.length >= 8;
    case "link":
      return v.toLowerCase().startsWith("http") && v.includes(".");
    case "number": {
      const n = parseFloat(v.replace(/[^0-9.]/g, ""));
      return !isNaN(n) && n > 0;
    }
  }
}

export function setProof(ideaId: string, milestoneId: string, value: string, verified: boolean): void {
  const proofs = loadProofs(ideaId);
  if (!value.trim()) {
    delete proofs[milestoneId];
  } else {
    proofs[milestoneId] = { value, verified, date: new Date().toISOString() };
  }
  saveProofs(ideaId, proofs);
  pushJourney();
}

function allLocalJourneys(): Record<string, ProofMap> {
  const out: Record<string, ProofMap> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith("romiia_journey_")) continue;
    try {
      out[k.slice("romiia_journey_".length)] = JSON.parse(localStorage.getItem(k) || "{}") as ProofMap;
    } catch {
      // skip a corrupt entry rather than fail the whole sync
    }
  }
  return out;
}

function pushJourney(): void {
  const userId = getSyncUserId();
  if (!userId) return;
  supabase
    .from("profiles")
    .update({ build_journey: JSON.stringify(allLocalJourneys()) })
    .eq("id", userId)
    .then(({ error }) => {
      if (error) console.error("[buildJourney] Couldn't sync your progress to your account:", error);
    });
}

/** Pulls every idea's proof map from the account into this browser's local
 *  cache. Called once after sign-in / session restore. Merges rather than
 *  overwrites: for each milestone, whichever proof has the newer `date` wins
 *  — so two devices that both logged progress before ever syncing don't
 *  clobber each other's proof. */
export async function pullJourney(userId: string): Promise<void> {
  const { data, error } = await supabase
    .from("profiles")
    .select("build_journey")
    .eq("id", userId)
    .maybeSingle<{ build_journey: string | null }>();
  if (error || !data?.build_journey) return;

  let remote: Record<string, ProofMap>;
  try {
    remote = JSON.parse(data.build_journey) as Record<string, ProofMap>;
  } catch {
    return; // corrupt/legacy blob — leave local state alone
  }

  for (const [ideaId, remoteProofs] of Object.entries(remote)) {
    const merged = loadProofs(ideaId);
    for (const [milestoneId, proof] of Object.entries(remoteProofs)) {
      const existing = merged[milestoneId];
      if (!existing || new Date(proof.date) > new Date(existing.date)) {
        merged[milestoneId] = proof;
      }
    }
    saveProofs(ideaId, merged);
  }
}

export function hasValidProof(ideaId: string, milestoneId: string): boolean {
  const p = loadProofs(ideaId)[milestoneId];
  const m = milestone(milestoneId);
  if (!p || !m) return false;
  return isValidProof(p.value, m.proof);
}

export function completedCount(ideaId: string): number {
  return MILESTONES.filter((m) => hasValidProof(ideaId, m.id)).length;
}

export function nextMilestone(ideaId: string): Milestone | undefined {
  return MILESTONES.find((m) => !hasValidProof(ideaId, m.id));
}

/** Best-effort check that a URL is actually live — the ONLY thing the app
 *  verifies itself, mirroring BuildJourney.verifyLink(_:) on iOS. A HEAD
 *  request from the browser is subject to CORS, so a blocked/opaque response
 *  is treated as "can't confirm" rather than "false", same conservative
 *  default the native check uses. */
export async function verifyLink(url: string): Promise<boolean> {
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) return false;
  } catch {
    return false;
  }
  try {
    await fetch(url, { method: "HEAD", mode: "no-cors" });
    return true;
  } catch {
    return false;
  }
}
