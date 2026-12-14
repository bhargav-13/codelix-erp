import React, { useEffect, useState } from 'react';
import { Boxes, Factory, ReceiptIndianRupee, ScanFace, ShoppingCart, Truck, type LucideIcon } from 'lucide-react';
import markRaw from '../assets/brand/codelix-mark.svg?raw';
import { CodelixLogo } from './brand';

/**
 * The opening animation: the Codelix mark draws itself, the ERP modules fly out and connect to it,
 * and their data flows back to the centre. About 3.6 seconds, once per browser tab; a click or any
 * key skips it. With reduced motion it is a still picture for a moment.
 */
const SEEN_KEY = 'app:intro';
const RUN_MS = 3400;
const FADE_MS = 420;

const MARK_PATHS = [...markRaw.matchAll(/\sd="([^"]+)"/g)].map(m => m[1]);

const MODULES: { icon: LucideIcon; label: string }[] = [
  { icon: ShoppingCart, label: 'Orders' },
  { icon: Boxes, label: 'Stock' },
  { icon: Factory, label: 'Production' },
  { icon: Truck, label: 'Dispatch' },
  { icon: ReceiptIndianRupee, label: 'Accounts' },
  { icon: ScanFace, label: 'Attendance' },
];
const RADIUS = 132;
const NODES = MODULES.map((m, i) => {
  const a = (-90 + i * 60) * Math.PI / 180;
  return { ...m, x: Math.round(Math.cos(a) * RADIUS), y: Math.round(Math.sin(a) * RADIUS), delay: 0.95 + i * 0.09 };
});

const shouldPlay = () => {
  if (typeof window === 'undefined' || /^\/(catalog|punch)/.test(window.location.pathname)) return false;
  try { return sessionStorage.getItem(SEEN_KEY) === null; } catch { return true; }
};

export const Intro: React.FC = () => {
  const [phase, setPhase] = useState<'play' | 'leave' | 'done'>(() => (shouldPlay() ? 'play' : 'done'));

  useEffect(() => {
    if (phase !== 'play') return;
    try { sessionStorage.setItem(SEEN_KEY, '1'); } catch { /* storage blocked */ }
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const leave = () => setPhase(p => (p === 'play' ? 'leave' : p));
    const timer = window.setTimeout(leave, still ? 900 : RUN_MS);
    window.addEventListener('keydown', leave);
    return () => { window.clearTimeout(timer); window.removeEventListener('keydown', leave); };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'leave') return;
    const timer = window.setTimeout(() => setPhase('done'), FADE_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  if (phase === 'done') return null;
  return (
    <div className={`cx-intro${phase === 'leave' ? ' cx-intro-out' : ''}`} role="presentation" onClick={() => setPhase('leave')}
      style={{ ['--intro-ms' as string]: `${RUN_MS}ms` }}>
      <div className="cx-intro-grid" />
      <CodelixLogo white className="cx-intro-by" />

      <div className="cx-intro-stage">
        <svg className="cx-intro-links" viewBox="-170 -170 340 340" aria-hidden="true">
          <circle className="cx-orbit" r={RADIUS} />
          {NODES.map(n => (
            <line key={n.label} x1="0" y1="0" x2={n.x} y2={n.y} pathLength={1} style={{ animationDelay: `${n.delay + 0.1}s` }} />
          ))}
          {NODES.map((n, i) => (
            <circle key={n.label} className="cx-flow" r="3" opacity="0">
              <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.15;.8;1" dur="1.5s" begin={`${1.7 + i * 0.16}s`} repeatCount="indefinite" />
              <animateMotion dur="1.5s" begin={`${1.7 + i * 0.16}s`} repeatCount="indefinite" path={`M${n.x} ${n.y}L0 0`} />
            </circle>
          ))}
        </svg>
        <i className="cx-intro-ripple" />
        {NODES.map(n => (
          <div key={n.label} className="cx-intro-node" style={{ ['--x' as string]: `${n.x}px`, ['--y' as string]: `${n.y}px`, ['--d' as string]: `${n.delay}s` }}>
            <i><n.icon size={22} strokeWidth={1.8} /></i>
            <span>{n.label}</span>
          </div>
        ))}
        <div className="cx-intro-core">
          <svg viewBox="0 0 83 117" aria-hidden="true">
            {MARK_PATHS.map((d, i) => <path key={i} d={d} pathLength={1} />)}
          </svg>
        </div>
      </div>

      <div className="cx-intro-title">Codelix <b>ERP</b></div>
      <div className="cx-intro-tag">Your whole factory, connected on one screen</div>
      <div className="cx-intro-bar"><i /></div>
      <div className="cx-intro-skip">Click anywhere to skip</div>
    </div>
  );
};
