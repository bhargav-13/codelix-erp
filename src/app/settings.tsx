import React, { createContext, useContext, useEffect, useState } from 'react';

/** Per-browser branding so the demo can be dressed up for each prospect. */
export interface CompanySettings {
  companyName: string;
  tagline: string;
  industry: 'forging' | 'plating' | 'manufacturing';
  accent: string;
  logoDataUrl?: string;
  dark: boolean;
}

/** The product's own name: shown on the trial ribbon and in the tour, whatever the company is called. */
export const PRODUCT_NAME = 'Codelix ERP';

const KEY = 'app:settings';
const envName = String(import.meta.env.VITE_COMPANY_NAME ?? '').trim();
const DEFAULTS: CompanySettings = {
  companyName: envName || PRODUCT_NAME,
  tagline: 'Manufacturing, simplified',
  industry: 'manufacturing',
  accent: '#2f6bf0',
  dark: false,
};

/** Codelix blue first (a shade deeper than the logo's #3E7DFC, so white text on it stays readable). */
export const ACCENTS = ['#2f6bf0', '#4338ca', '#0f766e', '#c2410c', '#be123c', '#7c3aed', '#111827'];
// Defaults of earlier builds: a browser still holding one moves to the brand blue; any other colour was chosen and stays.
const OLD_DEFAULT_ACCENTS = ['#4f46e5'];

function load(): CompanySettings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    // A browser that used an older build still holds the previous default name; a name the user typed is kept.
    if (/^4bit/i.test(String(saved.companyName ?? '')) || !String(saved.companyName ?? '').trim()) delete saved.companyName;
    if (OLD_DEFAULT_ACCENTS.includes(String(saved.accent ?? '').toLowerCase())) delete saved.accent;
    return { ...DEFAULTS, ...saved };
  } catch {
    return DEFAULTS;
  }
}

const Ctx = createContext<{ settings: CompanySettings; update: (p: Partial<CompanySettings>) => void } | null>(null);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState(load);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--accent', settings.accent);
    root.classList.toggle('dark', settings.dark);
    // Pages inside the app shell override this with "<page> · <company>".
    if (!document.querySelector('.app-root header')) document.title = settings.companyName;
  }, [settings]);

  const update = (p: Partial<CompanySettings>) =>
    setSettings(s => {
      const next = { ...s, ...p };
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage blocked */ }
      return next;
    });

  return <Ctx.Provider value={{ settings, update }}>{children}</Ctx.Provider>;
};

export const useSettings = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useSettings must be used within SettingsProvider');
  return c;
};
