// Shared "which account is currently signed in" pointer, set once by
// AuthProvider on sign-in / sign-up / session restore (see hooks/useAuth.tsx)
// and cleared on sign-out.
//
// Why this exists: commit.ts and buildJourney.ts are simple localStorage
// modules whose functions (commitToBuild, setProof, ...) are called from deep
// inside components like IdeaDetail.tsx with no userId in scope. Rather than
// threading a userId through every call site, those modules read the current
// user from here to know whether — and to which account — a write should
// also be pushed to Supabase, so "Build this one" and Build Journey progress
// follow the account to a new device instead of staying stuck in one
// browser's localStorage.
let currentUserId: string | null = null;

export function setSyncUserId(id: string | null): void {
  currentUserId = id;
}

export function getSyncUserId(): string | null {
  return currentUserId;
}
