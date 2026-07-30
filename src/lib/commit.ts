// Web port of IdeaStore.committedIdeaID / commitToBuild / clearCommitment —
// "Build this one" turns Home into that idea's daily build home. Client-side
// only for now (localStorage), same data-safety reasoning as buildJourney.ts:
// not folded into the shared encrypted blob.

const KEY = "romiia_committed_idea_id";

export function getCommittedId(): string | null {
  return localStorage.getItem(KEY);
}

export function isCommitted(ideaId: string): boolean {
  return getCommittedId() === ideaId;
}

export function commitToBuild(ideaId: string): void {
  localStorage.setItem(KEY, ideaId);
}

export function clearCommitment(): void {
  localStorage.removeItem(KEY);
}
