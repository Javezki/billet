/** Local UI preferences, persisted in localStorage (no backend needed). */

export type AnimPref = 'on' | 'off' | 'auto'

const KEY = 'billet.prefs.v1'

export interface Prefs {
  animations: AnimPref
}

const DEFAULTS: Prefs = { animations: 'auto' }

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { ...DEFAULTS }
    const parsed = JSON.parse(raw) as Partial<Prefs>
    return { ...DEFAULTS, ...(parsed.animations ? { animations: parsed.animations } : {}) }
  } catch {
    return { ...DEFAULTS }
  }
}

export function savePrefs(prefs: Prefs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs))
  } catch {
    /* storage unavailable — preference just won't persist */
  }
}

/** 'auto' defers to the OS; explicit on/off always win. */
export function animationsEnabled(pref: AnimPref): boolean {
  if (pref === 'on') return true
  if (pref === 'off') return false
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
