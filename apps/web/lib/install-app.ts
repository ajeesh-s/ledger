// apps/web/lib/install-app.ts
// "Add Calm Coins to your home screen": shared state for the install prompt card and the Settings card.
//
// Chromium fires `beforeinstallprompt` once, early in the page's life — often before the component that
// wants it has mounted — so the event is captured here at module level (this module is imported by the
// root-layout ServiceWorkerRegistration, so the listener is attached on every page).

import { useSyncExternalStore } from "react";
import { track } from "@/lib/analytics";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform?: string }>;
}

/** How this browser can install the app: a native prompt, iOS "Share → Add to Home Screen", or not at all. */
export type InstallMode = "prompt" | "ios" | null;

export interface InstallState {
  /** Already running as an installed app. */
  standalone: boolean;
  mode: InstallMode;
  /** Short analytics label for this platform. */
  platform: "android" | "desktop" | "ios";
  /** Just installed in this page session (the `appinstalled` event fired). */
  installed: boolean;
  /** False during server render / hydration, before the browser has been inspected. */
  ready: boolean;
}

const SERVER_STATE: InstallState = { standalone: false, mode: null, platform: "desktop", installed: false, ready: false };

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
let state: InstallState = SERVER_STATE;
let initialised = false;
const listeners = new Set<() => void>();

function isStandalone(): boolean {
  try {
    if (window.matchMedia?.("(display-mode: standalone)").matches) return true;
    if (window.matchMedia?.("(display-mode: fullscreen)").matches) return true;
    if (window.matchMedia?.("(display-mode: minimal-ui)").matches) return true;
    return (navigator as Navigator & { standalone?: boolean }).standalone === true;
  } catch {
    return false;
  }
}

function isIOS(): boolean {
  const ua = navigator.userAgent || "";
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  // iPadOS 13+ reports itself as a Mac; touch support gives it away.
  return navigator.platform === "MacIntel" && (navigator.maxTouchPoints ?? 0) > 1;
}

/** Real Safari on iOS (other iOS browsers and in-app webviews put "Add to Home Screen" elsewhere, if at all). */
function isIOSSafari(): boolean {
  const ua = navigator.userAgent || "";
  return isIOS() && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|YaBrowser|DuckDuckGo|GSA|FBAN|FBAV|Instagram|Line\/|Snapchat|Twitter/i.test(ua);
}

function compute(): InstallState {
  const standalone = isStandalone();
  const ios = isIOS();
  const platform: InstallState["platform"] = ios ? "ios" : /Android/i.test(navigator.userAgent || "") ? "android" : "desktop";
  let mode: InstallMode = null;
  if (!standalone && !installed) {
    if (deferred) mode = "prompt";
    else if (isIOSSafari()) mode = "ios";
  }
  return { standalone, mode, platform, installed, ready: true };
}

function emit() {
  const next = compute();
  if (
    next.standalone !== state.standalone ||
    next.mode !== state.mode ||
    next.platform !== state.platform ||
    next.installed !== state.installed
  ) {
    state = next;
    listeners.forEach((l) => l());
  }
}

/** Attaches the install listeners once. Safe to call many times; no-op on the server. */
export function initInstallApp() {
  if (initialised || typeof window === "undefined") return;
  initialised = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    // Keep Chrome's mini-infobar quiet; we show our own, friendlier card at a better moment.
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    installed = true;
    track("app_installed", state.platform);
    emit();
  });
  try {
    window.matchMedia("(display-mode: standalone)").addEventListener("change", emit);
  } catch {}
  state = compute();
}

if (typeof window !== "undefined") initInstallApp();

function subscribe(listener: () => void) {
  initInstallApp();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Opens the browser's install dialog (Chromium) — resolves to the outcome, or "unavailable" when there is
 * no native prompt to show (e.g. iOS, where people follow the Share → Add to Home Screen steps instead).
 */
export async function promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
  const event = deferred;
  if (!event) return "unavailable";
  // A prompt can only be used once.
  deferred = null;
  try {
    await event.prompt();
    const choice = await event.userChoice;
    emit();
    return choice.outcome;
  } catch {
    emit();
    return "unavailable";
  }
}

export function useInstallApp() {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER_STATE
  );
  return { ...snapshot, canInstall: snapshot.mode !== null, promptInstall };
}

/* ── When to offer the card (all browser storage wrapped: it may be blocked) ── */

const PREFS_KEY = "cc_install_prompt";
const SNOOZE_DAYS = 30;
/** Separate days the app must have been opened before we ask. */
export const MIN_VISIT_DAYS = 2;

interface InstallPrefs {
  /** Distinct local dates (YYYY-MM-DD) the app was opened; only the latest few are kept. */
  days: string[];
  snoozedUntil?: number;
  never?: boolean;
}

function readPrefs(): InstallPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { days: [] };
    const parsed = JSON.parse(raw) as Partial<InstallPrefs>;
    const prefs: InstallPrefs = {
      days: Array.isArray(parsed.days) ? parsed.days.filter((d) => typeof d === "string").slice(-5) : [],
    };
    if (typeof parsed.snoozedUntil === "number") prefs.snoozedUntil = parsed.snoozedUntil;
    if (parsed.never === true) prefs.never = true;
    return prefs;
  } catch {
    return { days: [] };
  }
}

function writePrefs(prefs: InstallPrefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {}
}

function today(now = new Date()) {
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${m}-${d}`;
}

/** Records today's visit and says whether the friendly install card may be shown now. */
export function recordVisitAndCheck(now = new Date()): boolean {
  const prefs = readPrefs();
  const day = today(now);
  if (!prefs.days.includes(day)) {
    prefs.days = [...prefs.days, day].slice(-5);
    writePrefs(prefs);
  }
  if (prefs.never) return false;
  if (prefs.snoozedUntil && prefs.snoozedUntil > now.getTime()) return false;
  return prefs.days.length >= MIN_VISIT_DAYS;
}

/** "Not now" — hides the card for 30 days. */
export function snoozeInstallPrompt(now = new Date()) {
  writePrefs({ ...readPrefs(), snoozedUntil: now.getTime() + SNOOZE_DAYS * 24 * 60 * 60 * 1000 });
}

/** "Don't ask again". (The Settings card still works.) */
export function neverAskInstall() {
  writePrefs({ ...readPrefs(), never: true });
}
