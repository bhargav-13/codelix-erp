import { useSyncExternalStore } from 'react';
import { loadLang, saveLang, type Lang } from './helpContent';

/**
 * The help language (English / Gujarati), shared by the help drawer, the welcome tour and the AI
 * showcase, and remembered in localStorage.
 */
let current: Lang = loadLang();
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function setLang(lang: Lang) {
  if (lang === current) return;
  current = lang;
  saveLang(lang);
  listeners.forEach(l => l());
}

export function useLang(): [Lang, (lang: Lang) => void] {
  return [useSyncExternalStore(subscribe, () => current), setLang];
}

/* ------------------------- "seen" flags, per browser ------------------------- */

const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* storage blocked */ } };

/** A one-time flag for a person on this browser, e.g. "has seen the welcome tour". */
export const seenFlag = (name: string, who: string) => ({
  get: () => read(`${name}:${who || 'user'}`) !== null,
  set: () => write(`${name}:${who || 'user'}`, new Date().toISOString()),
});

const HINTS_KEY = 'help:seen';
const TIPS_OFF_KEY = 'help:tips-off';

function hintRoutes(): string[] {
  try {
    const v = JSON.parse(read(HINTS_KEY) || '[]');
    return Array.isArray(v) ? v.filter(x => typeof x === 'string') : [];
  } catch { return []; }
}

/** The "new here?" hint is shown once per route. */
export const hints = {
  seen: (route: string) => hintRoutes().includes(route),
  mark: (route: string) => { const all = hintRoutes(); if (!all.includes(route)) write(HINTS_KEY, JSON.stringify([...all, route])); },
  off: () => read(TIPS_OFF_KEY) === '1',
  turnOff: () => write(TIPS_OFF_KEY, '1'),
};
