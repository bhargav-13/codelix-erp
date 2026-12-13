import React from 'react';
import * as demoStore from '../data/demoStore';
import { cx } from '../ui';

/**
 * A small "saved / saving / offline" light for the server-synced modules.
 *
 * It reads useStoreStatus() from data/demoStore, which returns
 * { state: 'synced' | 'saving' | 'offline', pending: number, serverBacked: boolean }. The hook is
 * looked up by name at run time, so the header still renders if the store stops exporting it (the
 * light is then simply absent), and an unexpected shape shows nothing rather than a wrong claim.
 */
type StatusHook = () => unknown;

const lookup = (mod: object, name: string): unknown => (mod as Record<string, unknown>)[name];
const exported = lookup(demoStore, 'useStoreStatus');
// Decided once per page load, so the same hook is called on every render.
const useStatus: StatusHook = typeof exported === 'function' ? (exported as StatusHook) : () => null;

const VIEW = {
  synced: { dot: 'bg-emerald-500', text: 'Saved', title: 'All changes are saved on the server' },
  saving: { dot: 'bg-amber-500', text: 'Saving…', title: 'Saving your changes to the server' },
  offline: { dot: 'bg-red-500', text: 'Offline', title: 'The server cannot be reached right now' },
} as const;

export const SyncStatus: React.FC<{ className?: string }> = ({ className }) => {
  const raw = useStatus();
  if (!raw || typeof raw !== 'object') return null;
  const { state, pending, serverBacked } = raw as { state?: unknown; pending?: unknown; serverBacked?: unknown };
  if (state !== 'synced' && state !== 'saving' && state !== 'offline') return null;
  const v = VIEW[state];
  const waiting = typeof pending === 'number' && pending > 0 ? pending : 0;
  const title = state === 'offline' && serverBacked === false
    ? 'Working offline: changes stay on this device and are not saved on the server'
    : state !== 'synced' && waiting
      ? `${v.title} · ${waiting} change${waiting === 1 ? '' : 's'} not yet saved on the server`
      : v.title;
  return (
    <span role="status" title={title} aria-label={title}
      className={cx('flex shrink-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-[12px]', state === 'offline' ? 'font-medium text-red-600 dark:text-red-400' : 'text-ink-3', className)}>
      <span className="relative grid h-2 w-2 place-items-center">
        {state === 'saving' && <i className={cx('live-ping absolute inset-0 rounded-full', v.dot)} />}
        <i className={cx('relative h-2 w-2 rounded-full', v.dot)} />
      </span>
      <span className="hidden md:inline">{v.text}{state === 'offline' && waiting ? ` · ${waiting}` : ''}</span>
    </span>
  );
};
