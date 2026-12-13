import { useEffect, useState } from 'react';

/**
 * Trial dates for demo installs, read once from the build-time environment.
 *
 *  VITE_TRIAL_STARTS  when the trial begins (optional). Before it, the ribbon says when it starts
 *                     and the workspace is open for setting up.
 *  VITE_TRIAL_ENDS    when the trial ends. Unset or unreadable = the ribbon shows "Demo workspace"
 *                     with no countdown.
 *  VITE_TRIAL_CONTACT whom to contact: a phone number, an e-mail address or a name.
 *
 * Both moments take a full ISO timestamp with its zone (2026-12-15T11:00:00+05:30), read as written,
 * or a plain date (2026-12-20) on the visitor's clock: the start of that day for STARTS, the end of
 * it for ENDS.
 *
 * The clock is the visitor's own, so this is a courtesy gate, not security: the backend should be
 * stopped or the logins disabled when a trial really has to end.
 */

function parseMoment(raw: unknown, endOfDay: boolean): number | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const d = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  const ms = d
    ? new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), ...(endOfDay ? [23, 59, 59, 999] as const : [0, 0, 0, 0] as const)).getTime()
    : Date.parse(s);
  return Number.isFinite(ms) ? ms : null;
}

const TRIAL_ENDS = parseMoment(import.meta.env.VITE_TRIAL_ENDS, true);
const startsRaw = parseMoment(import.meta.env.VITE_TRIAL_STARTS, false);
// A start with no end, or one after the end, says nothing useful.
const TRIAL_STARTS = TRIAL_ENDS != null && startsRaw != null && startsRaw < TRIAL_ENDS ? startsRaw : null;
export const TRIAL_CONTACT = String(import.meta.env.VITE_TRIAL_CONTACT ?? '').trim() || 'Codelix IT Solutions';

export const HOUR_MS = 3_600_000;
export const DAY_MS = 24 * HOUR_MS;

export interface Trial {
  /** False when no end is set: the workspace is a demo without a countdown. */
  dated: boolean;
  /** False until the start moment, when one is set. */
  started: boolean;
  ended: boolean;
  /** Time still to run, in milliseconds; 0 once ended. Before the start it is the whole length. */
  msLeft: number;
  startsOn: Date | null;
  endsOn: Date | null;
}

/** Trial state, re-checked every half minute so a tab left open still starts and ends on time. */
export function useTrial(): Trial {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (TRIAL_ENDS == null) return;
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  if (TRIAL_ENDS == null) return { dated: false, started: true, ended: false, msLeft: 0, startsOn: null, endsOn: null };
  const started = TRIAL_STARTS == null || now >= TRIAL_STARTS;
  return {
    dated: true,
    started,
    ended: now > TRIAL_ENDS,
    msLeft: Math.max(0, TRIAL_ENDS - (started ? now : TRIAL_STARTS ?? now)),
    startsOn: TRIAL_STARTS == null ? null : new Date(TRIAL_STARTS),
    endsOn: new Date(TRIAL_ENDS),
  };
}

/** "7 days left", "5 hours left", "20 minutes left": always rounded up, so it never reads zero early. */
export function timeLeft(ms: number): string {
  const unit = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'} left`;
  if (ms > DAY_MS) return unit(Math.ceil(ms / DAY_MS), 'day');
  if (ms > HOUR_MS) return unit(Math.ceil(ms / HOUR_MS), 'hour');
  return unit(Math.max(1, Math.ceil(ms / 60_000)), 'minute');
}
