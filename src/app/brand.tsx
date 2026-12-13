import React, { useEffect, useId, useState } from 'react';
import clsx from 'clsx';
import markRaw from '../assets/brand/codelix-mark.svg?raw';
import fullRaw from '../assets/brand/codelix-logo-full.svg?raw';

/**
 * Codelix brand pieces: the mark, the full logo, the AI glyph and the loader.
 * The drawings come from the company's own logo files in src/assets/brand, so a new logo file
 * changes every screen at once.
 */

export const BRAND_BLUE = '#3E7DFC';
export const BRAND_NAVY = '#31445E';

const MARK_PATHS = [...markRaw.matchAll(/\sd="([^"]+)"/g)].map(m => m[1]);

/** The two interlocking brackets. Brand blue unless `mono`, which follows the text colour. */
export const CodelixMark: React.FC<{ className?: string; mono?: boolean; title?: string }> = ({ className, mono, title }) => (
  <svg viewBox="0 0 83 117" className={className} fill={mono ? 'currentColor' : BRAND_BLUE} role={title ? 'img' : undefined}
    aria-label={title} aria-hidden={title ? undefined : true}>
    {MARK_PATHS.map((d, i) => <path key={i} d={d} />)}
  </svg>
);

// The lettering is black in the file; here it follows the text colour so it also reads on dark surfaces.
const fullAuto = fullRaw.replace(/<svg[^>]*>/, m => m.replace(/\s(width|height)="[^"]*"/g, '')).replace(/fill="black"/g, 'fill="currentColor"');
const fullWhite = fullAuto.replace(new RegExp(`fill="${BRAND_BLUE}"`, 'gi'), 'fill="currentColor"');
// Mark and "CODELIX" only: the small company line and the TM sign are unreadable below about 40px.
const compact = (svg: string) => svg.replace(/viewBox="[^"]*"/, 'viewBox="0 14 422 116"');

/**
 * The full Codelix logo. Set the height with a class (h-8, h-10 …); the width follows.
 * `white` paints the mark too, for coloured backgrounds. `compact` leaves out the small company line.
 */
export const CodelixLogo: React.FC<{ className?: string; white?: boolean; compact?: boolean }> = ({ className, white, compact: small }) => {
  const svg = white ? fullWhite : fullAuto;
  return (
    <span role="img" aria-label="Codelix IT Solutions" className={clsx('cx-logo inline-block shrink-0', white && 'text-white', className)}
      dangerouslySetInnerHTML={{ __html: small ? compact(svg) : svg }} />
  );
};

/**
 * The AI glyph: a spark at the centre of two orbits, in a blue-violet-cyan gradient.
 * `live` sets the two points travelling round the orbits.
 */
export const AiIcon: React.FC<{ size?: number; className?: string; live?: boolean; mono?: boolean }> = ({ size = 18, className, live = true, mono }) => {
  const id = useId().replace(/:/g, '');
  const paint = mono ? 'currentColor' : `url(#ai-${id})`;
  const orbit = 'M2 12a10 4.1 0 1 0 20 0a10 4.1 0 1 0 -20 0';
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={clsx('shrink-0', className)} fill="none" aria-hidden="true">
      {!mono && (
        <defs>
          <linearGradient id={`ai-${id}`} x1="2" y1="3" x2="22" y2="21" gradientUnits="userSpaceOnUse">
            <stop stopColor="#3E7DFC" /><stop offset=".55" stopColor="#8B5CF6" /><stop offset="1" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
      )}
      {[-38, 38].map((deg, i) => (
        <g key={deg} transform={`rotate(${deg} 12 12)`}>
          <path d={orbit} stroke={paint} strokeWidth="1.35" opacity=".85" />
          <circle r="1.55" fill={paint} cx={live ? 0 : i ? 22 : 2} cy={live ? 0 : 12}>
            {live && <animateMotion dur={i ? '3.4s' : '2.6s'} repeatCount="indefinite" path={orbit} keyPoints={i ? '1;0' : '0;1'} keyTimes="0;1" calcMode="linear" />}
          </circle>
        </g>
      ))}
      <path fill={paint} className={live ? 'ai-spark' : undefined}
        d="M12 5.6c.55 3.35 2.45 5.25 5.8 5.8v1.2c-3.35.55-5.25 2.45-5.8 5.8h-.001c-.55-3.35-2.45-5.25-5.8-5.8v-1.2c3.35-.55 5.25-2.45 5.8-5.8Z" />
    </svg>
  );
};

/**
 * The Codelix loader: the mark inside a turning ring, the two brackets easing apart and back.
 * `messages` are shown one after another under it (falls back to `label`).
 */
export const BrandLoader: React.FC<{ label?: string; messages?: string[]; size?: number; className?: string }> = ({ label, messages, size = 44, className }) => {
  const [i, setI] = useState(0);
  const many = messages && messages.length > 1;
  useEffect(() => {
    if (!many) return;
    const id = window.setInterval(() => setI(n => n + 1), 1100);
    return () => window.clearInterval(id);
  }, [many]);
  const text = messages?.length ? messages[i % messages.length] : label;
  return (
    <div role="status" className={clsx('flex flex-col items-center gap-3 text-ink-3', className)}>
      <span className="cx-loader" style={{ width: size, height: size }}>
        <i className="cx-loader-ring" />
        <svg viewBox="-14 -6 111 129" className="cx-loader-mark" fill={BRAND_BLUE} aria-hidden="true">
          {MARK_PATHS.map((d, n) => <path key={n} d={d} />)}
        </svg>
      </span>
      {text
        ? <span key={text} className="fade-in text-[13px]">{text}</span>
        : <span className="sr-only">Loading</span>}
    </div>
  );
};
