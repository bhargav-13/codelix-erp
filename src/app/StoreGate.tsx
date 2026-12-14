import React, { useEffect, useState } from 'react';
import { CloudOff } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { hydrate, leaveStore, useStoreStatus, workOffline } from './data/demoStore';
import { BrandLoader } from './brand';
import { Button, ErrorNote, cx } from './ui';

/**
 * Stands between login and the app: loads the shared store from the server before any page
 * reads it, and forgets it again on sign-out so the next user never sees stale rows.
 */
const StoreGate: React.FC<{ children: React.ReactNode; /** Load only these collections (the attendance app's login may read no others). */ only?: string[] }> = ({ children, only }) => {
  const scopeKey = only?.join(',') ?? '';
  const { isAuthenticated, signOut } = useAuth();
  const status = useStoreStatus();
  const [offline, setOffline] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ attempt: number; failed: boolean; error?: unknown } | null>(null);
  const fromServer = isAuthenticated && !offline;

  useEffect(() => {
    if (!fromServer) {
      // Nobody to load the server's copy for, or the user chose to carry on without it.
      workOffline();
      return leaveStore;
    }
    let current = true;
    hydrate(scopeKey ? scopeKey.split(',') : undefined).then(
      () => { if (current) setResult({ attempt, failed: false }); },
      error => { if (current) setResult({ attempt, failed: true, error }); },
    );
    return () => { current = false; leaveStore(); setResult(null); };
  }, [fromServer, attempt, scopeKey]);

  // A retry or reconnect is a new attempt, so an older answer never opens the gate.
  const retry = () => { setOffline(false); setAttempt(a => a + 1); };
  const done = result?.attempt === attempt ? result : null;
  const phase = !fromServer ? 'ready' : !done ? 'loading' : done.failed ? 'failed' : 'ready';

  if (phase === 'loading') {
    return (
      <div className="app-root grid h-screen place-items-center">
        <BrandLoader size={72} messages={['Opening your workspace', 'Loading orders and parties', 'Counting stock', 'Fetching job work', 'Getting attendance ready']} />
      </div>
    );
  }

  if (phase === 'failed') {
    return (
      <div className="app-root grid h-screen place-items-center px-4">
        <div className="flex max-w-md flex-col items-center text-center">
          <ErrorNote error={done?.error} onRetry={retry} />
          <Button variant="ghost" size="sm" className="-mt-8" onClick={() => { setOffline(true); setAttempt(a => a + 1); }}>Continue offline</Button>
          <p className="mt-2 text-[13px] text-ink-3">
            Offline, only the copy kept on this device opens. Changes stay on this device and are replaced by the
            server's data the next time it loads.
          </p>
        </div>
      </div>
    );
  }

  // Signed in but cut off from the server: say so, wherever the user is in the app.
  // A sign-in that has run out is not fixed by waiting, so it gets its own words and a way out.
  const expired = isAuthenticated && !offline && status.sessionExpired;
  const notice = !isAuthenticated ? null
    : offline ? 'Working offline: changes stay on this device.'
    : expired ? 'Your session has expired. Changes made since then are not saved: sign in again.'
    : status.state === 'offline' && status.pending > 0
      ? `${status.pending} ${status.pending === 1 ? 'change is' : 'changes are'} not saved on the server yet. Keep this tab open.`
      : null;

  return (
    <>
      {children}
      {notice && (
        <div role="status" className={cx('app-root fixed bottom-3 left-1/2 z-50 flex min-h-0 max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-line bg-surface py-1.5 pl-3 text-[13px] shadow-lg', offline || expired ? 'pr-1.5' : 'pr-3')}>
          <CloudOff size={15} className="shrink-0 text-amber-600" />
          <span>{notice}</span>
          {offline && <Button size="sm" variant="outline" onClick={retry}>Reconnect</Button>}
          {expired && <Button size="sm" variant="outline" onClick={signOut}>Sign in</Button>}
        </div>
      )}
    </>
  );
};

export default StoreGate;
