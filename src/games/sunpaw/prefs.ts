// How the game plays on this device, apart from sound (audio.ts) and theme (Base.astro).

export interface Prefs {
  /** Quick fights: no card by card counting, and a shorter enemy turn. */
  quick: boolean;
  /** Vibrate on hard hits, where the device can. */
  buzz: boolean;
}

const KEY = 'sunpaw:play';

export function loadPrefs(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { quick: p?.quick === true, buzz: p?.buzz !== false };
  } catch {
    return { quick: false, buzz: true };
  }
}

export function savePrefs(p: Prefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage may be off */
  }
}

/** Phones and tablets that can vibrate. iPhones can't, from a web page. */
export const canBuzz = () => typeof navigator !== 'undefined' && 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches;

export function buzz(p: Prefs, pattern: number | number[]) {
  if (p.buzz && canBuzz()) navigator.vibrate(pattern);
}
