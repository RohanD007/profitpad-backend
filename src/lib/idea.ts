/**
 * Shared, pure helpers for rendering generated ideas.
 * Kept framework-free so they can be unit-tested in isolation.
 */

export type RiskLevel = "low" | "medium" | "high";

export interface RiskMeta {
  level: RiskLevel;
  label: string;
  icon: string;
  /** Tailwind text-color class for the risk label. */
  textClass: string;
}

const RISK_META: Record<RiskLevel, RiskMeta> = {
  low: { level: "low", label: "Low patent risk", icon: "🟢", textClass: "text-green-500" },
  medium: { level: "medium", label: "Moderate patent risk", icon: "🟡", textClass: "text-amber-500" },
  high: { level: "high", label: "High patent risk", icon: "🔴", textClass: "text-red-500" },
};

/**
 * Resolves the risk level from the API response, tolerating older payloads
 * that only carried the boolean `hasPatent` flag.
 */
export function resolveRiskLevel(input: {
  riskLevel?: RiskLevel | string | null;
  hasPatent?: boolean;
}): RiskLevel {
  if (input.riskLevel === "low" || input.riskLevel === "medium" || input.riskLevel === "high") {
    return input.riskLevel;
  }
  return input.hasPatent ? "high" : "medium";
}

export function patentRiskMeta(level: RiskLevel): RiskMeta {
  return RISK_META[level];
}

/**
 * Splits a multi-line block into clean, non-empty lines with any leading
 * bullet/number markers stripped.
 */
export function parseBulletLines(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/^[•\-*\d.\s]+/, "").trim())
    .filter(Boolean);
}

/** Removes a leading "1. " style numbering from a single action step. */
export function cleanActionStep(step: string): string {
  return step.replace(/^\d+\.\s*/, "").trim();
}
