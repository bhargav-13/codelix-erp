import { useEffect, useState } from 'react';

/**
 * Trial dates for demo installs, read once from the build-time environment.
 *
 *  VITE_TRIAL_ENDS    last day of the trial. A plain date (2026-12-20) runs to the end of that day
 *                     on the visitor's clock; a full ISO timestamp is taken as written.
 *                     Unset or unreadable = the ribbon shows "Demo workspace" with no countdown.
 *  VITE_TRIAL_CONTACT whom to contact: a phone number, an e-mail address or a name.
 *
 * The clock is the visitor's own, so this is a courtesy gate, not security: the backend should be
 * stopped or the logins disabled when a trial really has to end.
 */

function parseEnd(raw: unknown): number | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const d = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  const ms = d ? new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), 23, 59, 59, 999).getTime() : Date.parse(s);
  return Number.isFinite(ms) ? ms : null;
}

const TRIAL_ENDS = parseEnd(import.meta.env.VITE_TRIAL_ENDS);
export const TRIAL_CONTACT = String(import.meta.env.VITE_TRIAL_CONTACT ?? '').trim() || 'Codelix IT Solutions';

const startOfDay = (ms: number) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };

export interface Trial {
  /** False when no end date is set: the workspace is a demo without a countdown. */
  dated: boolean;
  ended: boolean;
  /** Whole days still to come after today; 0 on the last day. */
  daysLeft: number;
  endsOn: Date | null;
}

/** Trial state, re-checked every minute so a tab left open still ends on time. */
export function useTrial(): Trial {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (TRIAL_ENDS == null) return;
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  if (TRIAL_ENDS == null) return { dated: false, ended: false, daysLeft: 0, endsOn: null };
  return {
    dated: true,
    ended: now > TRIAL_ENDS,
    daysLeft: Math.max(0, Math.round((startOfDay(TRIAL_ENDS) - startOfDay(now)) / 86_400_000)),
    endsOn: new Date(TRIAL_ENDS),
  };
}
