import { describe, it, expect } from "vitest";
import {
  resolveRiskLevel,
  patentRiskMeta,
  parseBulletLines,
  cleanActionStep,
} from "./idea";

describe("resolveRiskLevel", () => {
  it("uses an explicit risk level when present", () => {
    expect(resolveRiskLevel({ riskLevel: "low" })).toBe("low");
    expect(resolveRiskLevel({ riskLevel: "high" })).toBe("high");
  });

  it("falls back to hasPatent for legacy payloads", () => {
    expect(resolveRiskLevel({ hasPatent: true })).toBe("high");
    expect(resolveRiskLevel({ hasPatent: false })).toBe("medium");
  });

  it("ignores invalid risk strings", () => {
    expect(resolveRiskLevel({ riskLevel: "banana", hasPatent: false })).toBe("medium");
    expect(resolveRiskLevel({ riskLevel: null })).toBe("medium");
  });
});

describe("patentRiskMeta", () => {
  it("returns matching presentation metadata", () => {
    expect(patentRiskMeta("low").textClass).toContain("green");
    expect(patentRiskMeta("medium").textClass).toContain("amber");
    expect(patentRiskMeta("high").textClass).toContain("red");
    expect(patentRiskMeta("high").label).toMatch(/high/i);
  });
});

describe("parseBulletLines", () => {
  it("returns an empty array for empty input", () => {
    expect(parseBulletLines("")).toEqual([]);
    expect(parseBulletLines(null)).toEqual([]);
    expect(parseBulletLines(undefined)).toEqual([]);
  });

  it("strips bullet markers and blank lines", () => {
    const input = "• First point\n\n- Second point\n3. Third point";
    expect(parseBulletLines(input)).toEqual([
      "First point",
      "Second point",
      "Third point",
    ]);
  });
});

describe("cleanActionStep", () => {
  it("removes leading numbering", () => {
    expect(cleanActionStep("1. Validate with 5 users")).toBe("Validate with 5 users");
    expect(cleanActionStep("No numbering here")).toBe("No numbering here");
  });
});
