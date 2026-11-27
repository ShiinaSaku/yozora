/**
 * Theme controller shared by every island.
 *
 * Why not a store library: each Astro island is its own Svelte root, and module
 * state imported by two islands is not guaranteed to be the same instance. The
 * DOM (`html.dark`), `localStorage` and a window event are shared by definition,
 * so they are the source of truth here — any island can read or change the theme
 * and every other island stays in sync.
 *
 * `THEME_INIT_SCRIPT` is inlined in `<head>` to apply the stored theme before
 * first paint (no flash of the wrong theme). Keep it in sync with `applyTheme`.
 */

export type ThemeMode = "light" | "dark" | "system"
export type ResolvedTheme = "light" | "dark"

const THEME_STORAGE_KEY = "theme"
const THEME_EVENT = "yozora:theme-change"

const DARK_CLASS = "dark"
const DARK_THEME_COLOR = "#06070b"
const LIGHT_THEME_COLOR = "#fbf7ef"
const SYSTEM_QUERY = "(prefers-color-scheme: dark)"
const FALLBACK_MODE: ThemeMode = "dark"

const canUseDom = () =>
  typeof window !== "undefined" && typeof document !== "undefined"

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark" || value === "system"
}

/** The operating system preference, defaulting to dark when unknown. */
function systemTheme(): ResolvedTheme {
  if (!canUseDom() || typeof window.matchMedia !== "function") return "dark"
  return window.matchMedia(SYSTEM_QUERY).matches ? "dark" : "light"
}

/** Resolves a stored mode against an explicit system preference (testable). */
export function resolveTheme(
  mode: ThemeMode,
  system: ResolvedTheme = systemTheme()
): ResolvedTheme {
  return mode === "system" ? system : mode
}

function getStoredMode(): ThemeMode {
  if (!canUseDom()) return FALLBACK_MODE
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    return isThemeMode(stored) ? stored : FALLBACK_MODE
  } catch {
    return FALLBACK_MODE
  }
}

/** Applies a mode to the document and returns the resolved theme. */
function applyTheme(mode: ThemeMode = getStoredMode()): ResolvedTheme {
  const resolved = resolveTheme(mode)
  if (!canUseDom()) return resolved

  const root = document.documentElement
  root.classList.toggle(DARK_CLASS, resolved === "dark")
  root.style.colorScheme = resolved

  const themeColor = document.querySelector('meta[name="theme-color"]')
  if (themeColor) {
    themeColor.setAttribute(
      "content",
      resolved === "dark" ? DARK_THEME_COLOR : LIGHT_THEME_COLOR
    )
  }

  return resolved
}

/** Persists an explicit choice, applies it and notifies the other islands. */
export function setThemeMode(mode: ThemeMode): void {
  if (!canUseDom()) return
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode)
  } catch {
    // Private mode / storage disabled: still apply for this page view.
  }
  applyTheme(mode)
  window.dispatchEvent(new CustomEvent(THEME_EVENT))
}

/** Cycles light → dark → light, leaving "system" for the opposite theme. */
export function toggleTheme(): void {
  const resolved = resolveTheme(getStoredMode())
  setThemeMode(resolved === "dark" ? "light" : "dark")
}

export interface ThemeSnapshot {
  mode: ThemeMode
  resolved: ResolvedTheme
}

function themeSnapshot(): ThemeSnapshot {
  const mode = getStoredMode()
  return { mode, resolved: resolveTheme(mode) }
}

/**
 * Subscribes to theme changes from this island, other islands, another tab, or
 * the OS (when the mode is "system"). Calls back immediately, returns cleanup.
 */
export function watchTheme(
  callback: (snapshot: ThemeSnapshot) => void
): () => void {
  if (!canUseDom()) return () => {}

  const notify = () => callback(themeSnapshot())
  const media =
    typeof window.matchMedia === "function"
      ? window.matchMedia(SYSTEM_QUERY)
      : null

  const onSystemChange = () => {
    if (getStoredMode() !== "system") return
    applyTheme("system")
    notify()
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== THEME_STORAGE_KEY) return
    applyTheme()
    notify()
  }

  window.addEventListener(THEME_EVENT, notify)
  window.addEventListener("storage", onStorage)
  media?.addEventListener("change", onSystemChange)
  notify()

  return () => {
    window.removeEventListener(THEME_EVENT, notify)
    window.removeEventListener("storage", onStorage)
    media?.removeEventListener("change", onSystemChange)
  }
}

/**
 * Pre-paint theme script. Mirrors `getStoredMode` + `applyTheme` in plain JS so
 * it can run inline in `<head>` without shipping the module before first paint.
 * The `astro:*` listeners re-apply the class after client-side navigations,
 * because the router replaces the document element and would drop `html.dark`.
 */
export const THEME_INIT_SCRIPT = `(function () {
  var KEY = ${JSON.stringify(THEME_STORAGE_KEY)};
  var DARK_CLASS = ${JSON.stringify(DARK_CLASS)};
  var DARK_COLOR = ${JSON.stringify(DARK_THEME_COLOR)};
  var LIGHT_COLOR = ${JSON.stringify(LIGHT_THEME_COLOR)};
  var root = document.documentElement;
  function apply() {
    var mode = "dark";
    try {
      var stored = localStorage.getItem(KEY);
      if (stored === "light" || stored === "dark" || stored === "system") mode = stored;
    } catch (error) {}
    var dark = mode === "dark" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    root.classList.toggle(DARK_CLASS, dark);
    root.style.colorScheme = dark ? "dark" : "light";
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? DARK_COLOR : LIGHT_COLOR);
  }
  apply();
  document.addEventListener("astro:after-swap", apply);
  document.addEventListener("astro:page-load", apply);
})();`
