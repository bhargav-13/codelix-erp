import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * True once the nearest <Rise> has scrolled into view. Counters, rings, meters
 * and tanks wait for it, so a panel animates when it is first seen rather than
 * at page load. Defaults to true for anything used outside a <Rise>.
 */
const Seen = createContext(true);
const useSeen = () => useContext(Seen);

/** Eases a number from 0 (or its previous value) to `target`. */
export function useCountUp(target: number, ms = 1100) {
  const [v, setV] = useState(reduced() ? target : 0);
  const from = useRef(0);
  useEffect(() => {
    if (reduced()) { setV(target); return; }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / ms);
      const e = 1 - Math.pow(1 - p, 3);
      setV(a + (target - a) * e);
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

export const CountUp: React.FC<{ value: number; format: (n: number) => string; ms?: number }> = ({ value, format, ms }) => {
  const seen = useSeen();
  const v = useCountUp(seen ? value : 0, ms);
  return <>{format(v)}</>;
};

/** Fade-and-rise the first time the block scrolls into view; `delay` staggers siblings. */
export const Rise: React.FC<{ delay?: number; className?: string; children: React.ReactNode }> = ({ delay = 0, className, children }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(reduced);
  useEffect(() => {
    const el = ref.current;
    if (seen || !el) return;
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { setSeen(true); io.disconnect(); }
    }, { threshold: 0.08 });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  return (
    <div ref={ref} className={`${seen ? 'rise' : 'opacity-0'} ${className ?? ''}`} style={{ animationDelay: `${delay}ms` }}>
      <Seen.Provider value={seen}>{children}</Seen.Provider>
    </div>
  );
};

/** Progress ring that sweeps to `pct` once seen. */
export const Ring: React.FC<{ pct: number; size?: number; stroke?: number; color?: string; children?: React.ReactNode }> = ({
  pct, size = 120, stroke = 10, color = 'var(--accent)', children,
}) => {
  const seen = useSeen();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const [shown, setShown] = useState(reduced() ? pct : 0);
  useEffect(() => {
    if (!seen) return;
    const t = setTimeout(() => setShown(pct), 80);
    return () => clearTimeout(t);
  }, [pct, seen]);
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, shown / 100)))}
          style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(.2,.7,.2,1)' }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
};

/** Bar that grows from the left once seen; `pct` is 0–100. `moving` adds travelling stripes for work in progress. */
export const Meter: React.FC<{ pct: number; color?: string; delay?: number; className?: string; moving?: boolean }> = ({
  pct, color = 'var(--accent)', delay = 0, className, moving,
}) => {
  const seen = useSeen();
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-muted ${className ?? ''}`}>
      <div className={`h-full origin-left rounded-full ${seen ? 'grow-x' : 'scale-x-0'} ${moving ? 'stripes' : ''}`}
        style={{ width: `${Math.max(2, Math.min(100, pct))}%`, backgroundColor: color, animationDelay: `${delay}ms` }} />
    </div>
  );
};

/** One stage of a funnel: a centred bar that opens out from the middle once seen. */
export const FunnelBar: React.FC<{ pct: number; color: string; delay?: number; children?: React.ReactNode }> = ({ pct, color, delay = 0, children }) => {
  const seen = useSeen();
  return (
    <div className={`mx-auto flex h-7 items-center justify-center rounded-md text-[11px] font-semibold text-white transition-[filter] group-hover:brightness-110 ${seen ? 'grow-x' : 'scale-x-0'}`}
      style={{ width: `${Math.max(16, pct)}%`, background: color, animationDelay: `${delay}ms`, transformOrigin: 'center' }}>{children}</div>
  );
};

export interface Slice { label: string; value: number; color: string }

/**
 * Donut whose slices draw themselves in one after another. Controlled hover:
 * pass `active` / `onActive` to link it with a legend, so pointing at either
 * one lights up the other.
 */
export const Donut: React.FC<{
  slices: Slice[]; size?: number; stroke?: number; active: number | null; onActive: (i: number | null) => void; children?: React.ReactNode;
}> = ({ slices, size = 180, stroke = 22, active, onActive, children }) => {
  const seen = useSeen();
  const [drawn, setDrawn] = useState(reduced);
  useEffect(() => {
    if (!seen) return;
    const t = setTimeout(() => setDrawn(true), 120);
    return () => clearTimeout(t);
  }, [seen]);
  const r = (size - stroke - 8) / 2;
  const c = 2 * Math.PI * r;
  const total = slices.reduce((s, x) => s + x.value, 0) || 1;
  const gap = slices.length > 1 ? 3 : 0;
  // Where each slice starts along the ring.
  const starts = slices.map((_, i) => slices.slice(0, i).reduce((s, x) => s + x.value, 0) / total * c);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} onMouseLeave={() => onActive(null)}>
      <svg width={size} height={size} className="-rotate-90 overflow-visible">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
        {slices.map((s, i) => {
          const len = Math.max(0, (s.value / total) * c - gap);
          const offset = starts[i];
          const on = active === i;
          return (
            <circle key={s.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color}
              strokeWidth={on ? stroke + 8 : stroke}
              strokeDasharray={`${drawn ? len : 0} ${c}`} strokeDashoffset={-offset}
              opacity={active === null || on ? 1 : 0.3}
              onMouseEnter={() => onActive(i)}
              style={{
                cursor: 'pointer',
                transition: `stroke-dasharray .9s cubic-bezier(.2,.7,.2,1) ${i * 140}ms, stroke-width .2s ease, opacity .2s ease`,
              }} />
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
};

/** Liquid tank: fills to `pct` with a slow wave on top. Used for stock levels. */
export const Tank: React.FC<{ pct: number; color: string; delay?: number; children?: React.ReactNode }> = ({ pct, color, delay = 0, children }) => {
  const seen = useSeen();
  const [level, setLevel] = useState(reduced() ? pct : 0);
  useEffect(() => {
    if (!seen) return;
    const t = setTimeout(() => setLevel(pct), 80 + delay);
    return () => clearTimeout(t);
  }, [pct, seen, delay]);
  const h = Math.max(6, Math.min(100, level));
  return (
    <div className="relative h-[84px] w-full overflow-hidden rounded-xl border border-line bg-muted">
      <div className="absolute inset-x-0 bottom-0" style={{ height: `${h}%`, transition: 'height 1.4s cubic-bezier(.2,.7,.2,1)' }}>
        <svg className="wave absolute -top-[7px] left-0 h-2 w-[200%]" viewBox="0 0 200 8" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 4 Q 12.5 0 25 4 T 50 4 T 75 4 T 100 4 T 125 4 T 150 4 T 175 4 T 200 4 V8 H0 Z" fill={`color-mix(in srgb, ${color} 78%, #fff)`} opacity=".85" />
        </svg>
        <div className="h-full w-full" style={{ background: `linear-gradient(color-mix(in srgb, ${color} 78%, #fff), ${color})`, opacity: 0.85 }} />
      </div>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
};

/** Card surface with a soft light that follows the pointer. */
export const Spotlight: React.FC<{ className?: string; color?: string; children: React.ReactNode }> = ({ className, color = 'var(--accent)', children }) => {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: React.MouseEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  return (
    <div ref={ref} onMouseMove={move} className={`spot ${className ?? ''}`} style={{ '--spot': color } as React.CSSProperties}>
      {children}
    </div>
  );
};

export const Spark: React.FC<{ data: number[]; color?: string; id: string }> = ({ data, color = 'var(--accent)', id }) => (
  <div className="h-10 w-full">
    <ResponsiveContainer>
      <AreaChart data={data.map((v, i) => ({ i, v }))} margin={{ top: 2, bottom: 0, left: 0, right: 0 }}>
        <defs>
          <linearGradient id={`sp-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.35} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#sp-${id})`} isAnimationActive animationDuration={1200} />
      </AreaChart>
    </ResponsiveContainer>
  </div>
);

export const LiveDot: React.FC<{ color?: string }> = ({ color = '#10b981' }) => (
  <span className="relative inline-flex h-2.5 w-2.5">
    <span className="live-ping absolute inline-flex h-full w-full rounded-full" style={{ background: color }} />
    <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ background: color }} />
  </span>
);
