import { supabase } from "./supabaseClient";

// Mirrors ProfitPad/Models/IdeaStore.swift's FounderProfile fields exactly, so
// the context string fed to the AI reads the same way on web as on iOS.
export interface FounderProfile {
  name: string;
  goal: string;
  skills: string[];
  constraints: string[];
  preferredPlatforms: string[];
  timePerDayMinutes: number;
  riskTolerance: number; // 1-5
}

export const EMPTY_FOUNDER_PROFILE: FounderProfile = {
  name: "",
  goal: "",
  skills: [],
  constraints: [],
  preferredPlatforms: [],
  timePerDayMinutes: 30,
  riskTolerance: 3,
};

// Same option lists as FounderProfileView.swift, so the choices on web match iOS.
export const GOAL_OPTIONS = [
  "Quit my 9-to-5", "Build a side income", "Replace my salary", "Make my first $1,000 online",
  "Launch my first product", "Get my first 100 customers", "Create passive income",
  "Go full-time on my own thing", "Find a profitable niche", "Build & sell a business",
  "Solve a problem I care about", "Build something I'm proud of",
];

export const SKILL_OPTIONS = [
  "Design", "Writing", "Coding", "Sales", "Marketing", "Social media", "Video editing",
  "Public speaking", "Teaching", "Community", "Finance", "Operations", "Product",
  "Photography", "SEO", "No-code tools", "Customer support", "Networking",
];

export const CONSTRAINT_OPTIONS = [
  "Small budget", "No coding skills", "Limited time", "Solo (no team)", "No audience yet",
  "Have a full-time job", "Student", "Parent", "Need income fast", "Risk-averse",
  "No design skills", "Prefer behind the scenes", "New to business", "Limited tech skills",
  "Can't quit my job yet",
];

export const PLATFORM_OPTIONS = ["iOS app", "Android app", "Web app", "No-code", "Physical", "Service"];

interface ProfileRow {
  founder_profile: string | null;
}

/** Founder profile is stored as plain (unencrypted) JSON text on the account's
 *  `profiles` row — matches AuthManager.swift's fetchFounderProfile/saveFounderProfile
 *  on iOS exactly (no goal/skills content is sensitive enough to warrant the
 *  idea-content encryption scheme, and keeping it plain is what lets it sync
 *  the same way on both platforms). */
export async function fetchFounderProfile(userId: string): Promise<FounderProfile | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("founder_profile")
    .eq("id", userId)
    .maybeSingle<ProfileRow>();
  if (error || !data?.founder_profile) return null;
  try {
    const parsed = JSON.parse(data.founder_profile) as Partial<FounderProfile>;
    return { ...EMPTY_FOUNDER_PROFILE, ...parsed };
  } catch {
    return null;
  }
}

export async function saveFounderProfile(userId: string, profile: FounderProfile): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update({ founder_profile: JSON.stringify(profile) })
    .eq("id", userId);
  if (error) throw error;
}

/** Builds the same context string IdeaStore.founderPromptContext() builds on
 *  iOS, so idea generation is tailored the same way regardless of platform. */
export function founderPromptContext(p: FounderProfile): string {
  const lines: string[] = [];
  if (p.name) {
    lines.push(
      `Name: ${p.name} — use this name EXACTLY as written. NEVER invent, add, complete, or guess a last name, surname, initial, or any additional name. If only a first name is given, use ONLY that.`,
    );
  }
  if (p.skills.length) lines.push(`Skills/strengths: ${p.skills.join(", ")}`);
  if (p.timePerDayMinutes > 0) lines.push(`Time available: about ${p.timePerDayMinutes} minutes/day`);
  lines.push(`Risk tolerance: ${p.riskTolerance}/5 (1 = very cautious, 5 = bold)`);
  if (p.constraints.length) lines.push(`Constraints (budget, tools, etc.): ${p.constraints.join(", ")}`);
  if (p.preferredPlatforms.length) lines.push(`Prefers building for: ${p.preferredPlatforms.join(", ")}`);
  if (p.goal) lines.push(`Goal: ${p.goal}`);
  return lines.join("\n");
}
