import React from 'react';
import { Clock, Lock, LogOut, Mail, Phone } from 'lucide-react';
import { PRODUCT_NAME } from '../settings';
import { cx } from '../ui';
import { TRIAL_CONTACT, type Trial } from './trial';

/** Trial ribbon and trial-ended screen for demo installs. The dates and the contact come from ./trial. */

const email = /[^\s,;<>()]+@[^\s,;<>()]+\.[^\s,;<>()]+/.exec(TRIAL_CONTACT)?.[0];
const phone = /\+?\d[\d\s-]{6,}\d/.exec(TRIAL_CONTACT)?.[0];

const fmt = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** One slim line above the app: product, "Demo workspace", and the days left when an end date is set. */
export const TrialRibbon: React.FC<{ trial: Trial }> = ({ trial }) => {
  const last = trial.dated && trial.daysLeft <= 2;
  return (
    <div
      role="status"
      className={cx(
        'flex h-7 shrink-0 items-center justify-center gap-2 overflow-hidden border-b border-line px-3 text-[12px]',
        last ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300' : 'bg-accent-soft text-ink-2',
      )}
    >
      <span className="truncate">
        <b className={cx('font-semibold', !last && 'text-accent')}>{PRODUCT_NAME}</b>
        <span className="mx-1.5 opacity-60">·</span>Demo workspace
      </span>
      {trial.dated && trial.endsOn && (
        <span
          title={`Trial ends on ${trial.endsOn.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`}
          className={cx('inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-px font-semibold',
            last ? 'bg-amber-500/25' : 'bg-surface text-ink')}
        >
          <Clock size={11} />
          {trial.daysLeft === 0 ? 'Ends today' : `${trial.daysLeft} ${trial.daysLeft === 1 ? 'day' : 'days'} left`}
        </span>
      )}
      {trial.dated && trial.endsOn && <span className="hidden shrink-0 opacity-70 md:inline">until {fmt(trial.endsOn)}</span>}
      <span className="hidden min-w-0 truncate opacity-70 lg:inline">
        <span className="mx-1 opacity-60">·</span>Questions? {TRIAL_CONTACT}
      </span>
    </div>
  );
};

/** Shown in place of the whole app once the end date has passed. There is nothing to dismiss. */
export const TrialEnded: React.FC<{ onSignOut?: () => void }> = ({ onSignOut }) => (
  <div className="app-root fixed inset-0 z-[100] grid place-items-center overflow-y-auto p-6">
    <div role="alertdialog" aria-modal="true" aria-labelledby="trial-ended-title"
      className="pop-in w-full max-w-md rounded-2xl border border-line bg-surface p-8 text-center shadow-2xl">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-accent-soft text-accent"><Lock size={24} /></span>
      <h1 id="trial-ended-title" className="mt-5 text-[20px] font-semibold tracking-tight">Your trial has ended</h1>
      <p className="mt-2 text-ink-2">
        Thank you for trying {PRODUCT_NAME}. To keep working, get in touch and we will set up your full workspace.
      </p>
      <div className="mt-6 rounded-xl bg-muted px-4 py-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">Contact</div>
        <div className="mt-1 break-words text-[15px] font-medium">{TRIAL_CONTACT}</div>
        {(phone || email) && (
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {phone && (
              <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-3 text-[13px] font-medium text-accent-fg hover:brightness-110">
                <Phone size={15} /> Call
              </a>
            )}
            {email && (
              <a href={`mailto:${email}?subject=${encodeURIComponent(`${PRODUCT_NAME} trial`)}`} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] font-medium hover:bg-muted">
                <Mail size={15} /> E-mail
              </a>
            )}
          </div>
        )}
      </div>
      {onSignOut && (
        <button onClick={onSignOut} className="mx-auto mt-5 flex items-center gap-1.5 text-[13px] text-ink-3 hover:text-ink">
          <LogOut size={14} /> Sign out
        </button>
      )}
    </div>
  </div>
);
