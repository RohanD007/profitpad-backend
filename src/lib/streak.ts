// Client-side daily build streak — same spirit as StreakManager.swift
// (consecutive days with a real action), kept local to the browser for now.

const CURRENT_KEY = "romiia_streak_current";
const BEST_KEY = "romiia_streak_best";
const LAST_DAY_KEY = "romiia_streak_last_day";

function todayKey(): string {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

function daysBetween(a: string, b: string): number {
  const da = new Date(a + "T00:00:00Z").getTime();
  const db = new Date(b + "T00:00:00Z").getTime();
  return Math.round((db - da) / 86_400_000);
}

export interface StreakState {
  current: number;
  best: number;
}

export function getStreak(): StreakState {
  const current = Number(localStorage.getItem(CURRENT_KEY) ?? "0");
  const best = Number(localStorage.getItem(BEST_KEY) ?? "0");
  return { current, best };
}

/** Call once per meaningful action (idea saved, milestone proven, agent run,
 *  etc.) — advances the streak for consecutive days, resets on a gap. */
export function recordActivity(): StreakState {
  const today = todayKey();
  const lastDay = localStorage.getItem(LAST_DAY_KEY);
  let { current, best } = getStreak();

  if (lastDay === today) {
    // Already logged today — no change.
  } else if (lastDay) {
    const gap = daysBetween(lastDay, today);
    current = gap === 1 ? current + 1 : 1;
  } else {
    current = 1;
  }

  best = Math.max(best, current);
  localStorage.setItem(CURRENT_KEY, String(current));
  localStorage.setItem(BEST_KEY, String(best));
  localStorage.setItem(LAST_DAY_KEY, today);
  return { current, best };
}
