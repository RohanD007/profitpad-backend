// Web port of PrivacyView.swift's PrivacySettings — same 4 toggles, same
// persisted-by-default behavior (Limit Analytics forced on once, like iOS's
// migration), with real effects wherever a browser equivalent exists.
const KEYS = {
  redact: "privacy_redactPrivateData",
  limitAnalytics: "privacy_limitAnalytics",
  appLock: "privacy_appLockAndShield",
  clearClipboard: "privacy_clearClipboardOnExit",
  limitAnalyticsMigrated: "privacy_limitAnalytics_default_on_v1",
} as const;

function getBool(key: string, fallback = false): boolean {
  const v = localStorage.getItem(key);
  return v === null ? fallback : v === "true";
}
function setBool(key: string, value: boolean) {
  localStorage.setItem(key, String(value));
}

// Privacy-first default, same migration as iOS: force Limit Analytics ON
// once, then respect the user's own choice afterward.
if (typeof window !== "undefined" && !getBool(KEYS.limitAnalyticsMigrated)) {
  setBool(KEYS.limitAnalytics, true);
  setBool(KEYS.limitAnalyticsMigrated, true);
}

export interface PrivacySettingsState {
  redactPrivateData: boolean;
  limitAnalytics: boolean;
  appLockAndShield: boolean;
  clearClipboardOnExit: boolean;
}

export function loadPrivacySettings(): PrivacySettingsState {
  return {
    redactPrivateData: getBool(KEYS.redact),
    limitAnalytics: getBool(KEYS.limitAnalytics, true),
    appLockAndShield: getBool(KEYS.appLock),
    clearClipboardOnExit: getBool(KEYS.clearClipboard),
  };
}

export function setRedactPrivateData(v: boolean) { setBool(KEYS.redact, v); }
export function setLimitAnalytics(v: boolean) { setBool(KEYS.limitAnalytics, v); }
export function setClearClipboardOnExit(v: boolean) {
  setBool(KEYS.clearClipboard, v);
  applyClipboardGuard(v);
}
export function setAppLockAndShield(v: boolean) {
  setBool(KEYS.appLock, v);
  if (!v) sessionStorage.removeItem("privacy_locked");
}

// ClipboardGuard — best-effort port: when the tab is hidden, clear the
// clipboard, same trigger iOS uses (willResignActive). The Clipboard API
// requires a user gesture in most browsers, so this can silently no-op —
// it degrades gracefully rather than throwing.
let clipboardListenerAttached = false;
function applyClipboardGuard(enabled: boolean) {
  if (!enabled || clipboardListenerAttached) return;
  clipboardListenerAttached = true;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && getBool(KEYS.clearClipboard)) {
      navigator.clipboard?.writeText("").catch(() => {});
    }
  });
}

// PrivacyGate — web equivalent of PrivacyShield: when App Lock is on and the
// tab regains focus after being hidden, require the account password again
// before the app content is usable. `isLocked()` drives a full-screen lock
// overlay the same way PrivacyGate's lockScreen does on iOS.
export function isLocked(): boolean {
  return getBool(KEYS.appLock) && sessionStorage.getItem("privacy_locked") === "true";
}
export function unlock() {
  sessionStorage.removeItem("privacy_locked");
}
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && getBool(KEYS.appLock)) {
      sessionStorage.setItem("privacy_locked", "true");
    }
  });
  applyClipboardGuard(getBool(KEYS.clearClipboard));
}
