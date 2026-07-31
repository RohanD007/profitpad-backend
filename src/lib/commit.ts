// Web port of IdeaStore.committedIdeaID / commitToBuild / clearCommitment —
// "Build this one" turns Home into that idea's daily build home.
//
// Reads stay instant and synchronous (localStorage, unchanged API), but every
// write is also pushed to the account's `profiles.committed_idea_id` column
// in the background, and pullCommitted() mirrors that column back into
// localStorage once at sign-in — so committing to an idea on one device
// shows up as "you're building" on every other device signed into the same
// account, the same way the idea content itself already does.
import { supabase } from "./supabaseClient";
import { getSyncUserId } from "./syncContext";

const KEY = "romiia_committed_idea_id";

export function getCommittedId(): string | null {
  return localStorage.getItem(KEY);
}

export function isCommitted(ideaId: string): boolean {
  return getCommittedId() === ideaId;
}

export function commitToBuild(ideaId: string): void {
  localStorage.setItem(KEY, ideaId);
  pushCommitted(ideaId);
}

export function clearCommitment(): void {
  localStorage.removeItem(KEY);
  pushCommitted(null);
}

function pushCommitted(ideaId: string | null): void {
  const userId = getSyncUserId();
  if (!userId) return;
  supabase
    .from("profiles")
    .update({ committed_idea_id: ideaId })
    .eq("id", userId)
    .then(({ error }) => {
      if (error) console.error("[commit] Couldn't sync your committed idea to your account:", error);
    });
}

/** Pulls the account's committed idea (possibly set on a different device)
 *  into this browser's local cache. Called once after sign-in / session
 *  restore, before the rest of the app reads getCommittedId(), so a new
 *  device picks up "you're building X" automatically instead of showing the
 *  empty state until the user re-commits by hand. */
export async function pullCommitted(userId: string): Promise<void> {
  const { data, error } = await supabase
    .from("profiles")
    .select("committed_idea_id")
    .eq("id", userId)
    .maybeSingle<{ committed_idea_id: string | null }>();
  // A fetch error (offline, RLS hiccup, column not migrated yet on an older
  // deploy) should never wipe out what this browser already has — only trust
  // a successful response.
  if (error || data === null) return;
  if (data.committed_idea_id) {
    localStorage.setItem(KEY, data.committed_idea_id);
  } else {
    localStorage.removeItem(KEY);
  }
}
