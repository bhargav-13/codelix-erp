import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, HelpCircle, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Search, Settings as SettingsIcon, Sun, TriangleAlert } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useBlackMode } from '../contexts/BlackModeContext';
import { AiIcon, CodelixLogo, CodelixMark } from './brand';
import { AiShowcase } from './help/AiShowcase';
import { HelpDrawer, HelpHint } from './help/HelpDrawer';
import { helpFor } from './help/helpContent';
import { hints, seenFlag } from './help/lang';
import { SyncStatus } from './help/SyncStatus';
import { useTrial } from './help/trial';
import { TrialEnded, TrialRibbon } from './help/TrialRibbon';
import { WelcomeTour } from './help/WelcomeTour';
import { ALL_ITEMS, NAV } from './nav';
import { useSettings } from './settings';
import { cx, Reveal, Toaster } from './ui';

/** The Codelix mark in the current text colour (a watermark on coloured panels). */
export const BrandMark: React.FC<{ className?: string }> = ({ className }) => <CodelixMark mono className={className} />;

/** Company logo: the uploaded one from Settings, else the Codelix mark on a white tile. */
export const Logo: React.FC<{ size?: number; className?: string }> = ({ size = 32, className }) => {
  const { settings } = useSettings();
  if (settings.logoDataUrl) {
    return <img src={settings.logoDataUrl} alt={settings.companyName} style={{ width: size, height: size }} className={cx('shrink-0 rounded-lg object-contain', className)} />;
  }
  return (
    <span
      role="img"
      aria-label={settings.companyName}
      style={{ width: size, height: size }}
      className={cx('grid shrink-0 place-items-center rounded-[28%] border border-line bg-white shadow-[0_2px_8px_-3px_rgb(62_125_252/.45)]', className)}
    >
      <CodelixMark className="h-[66%] w-auto" />
    </span>
  );
};

/** Keeps a crash in one page from blanking the whole app: the shell stays usable and the page offers a retry. */
class PageBoundary extends React.Component<{ children: React.ReactNode }, { error: unknown }> {
  state = { error: null as unknown };
  static getDerivedStateFromError(error: unknown) { return { error }; }
  componentDidCatch(error: unknown) { console.error(error); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex flex-col items-center gap-3 py-24 text-center">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-red-500/10 text-red-600"><TriangleAlert size={20} /></span>
        <div className="text-[16px] font-semibold">This page ran into a problem</div>
        <div className="max-w-sm text-ink-3">Your data is safe. Try again, or pick another page from the menu.</div>
        <button onClick={() => this.setState({ error: null })} className="mt-1 h-8 rounded-lg border border-line bg-surface px-3 text-[13px] font-medium hover:bg-muted">Try again</button>
      </div>
    );
  }
}

const isMac =typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** Avatar button with who is signed in, a link to Settings and sign out. */
const UserMenu: React.FC<{ name: string; detail: string; onSignOut: () => void }> = ({ name, detail, onSignOut }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    window.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); window.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Account"
        className={cx('grid h-8 w-8 place-items-center rounded-full bg-accent-soft text-[12px] font-semibold uppercase text-accent transition-shadow',
          open ? 'ring-2 ring-accent/40' : 'hover:ring-2 hover:ring-line')}
      >
        {name.slice(0, 1) || 'U'}
      </button>
      {open && (
        <div role="menu" className="menu-down absolute right-0 top-10 z-50 w-60 overflow-hidden rounded-xl border border-line bg-surface p-1.5 shadow-[0_18px_50px_-12px_rgb(15_23_42/.28)]">
          <div className="px-2.5 py-2">
            <div className="truncate font-medium">{name}</div>
            <div className="truncate text-[12px] text-ink-3">{detail}</div>
          </div>
          <div className="my-1 h-px bg-line" />
          <NavLink to="/settings" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-ink-2 hover:bg-muted hover:text-ink">
            <SettingsIcon size={16} /> Settings
          </NavLink>
          <button role="menuitem" onClick={onSignOut} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-red-600 hover:bg-red-500/10">
            <LogOut size={16} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
};

/** Ctrl+K quick jump across every module. */
const CommandSearch: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const results = useMemo(
    () => ALL_ITEMS.filter(i => `${i.group} ${i.label}`.toLowerCase().includes(q.toLowerCase())).slice(0, 10),
    [q],
  );
  useEffect(() => { if (open) { setQ(''); setActive(0); setTimeout(() => inputRef.current?.focus(), 0); } }, [open]);
  if (!open) return null;
  const go = (path: string) => { navigate(path); onClose(); };
  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black/30 px-4 pt-[12vh]" onClick={onClose}>
      <div className="h-fit w-full max-w-lg overflow-hidden rounded-xl bg-surface shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-line px-4">
          <Search size={16} className="text-ink-3" />
          <input
            ref={inputRef}
            value={q}
            onChange={e => { setQ(e.target.value); setActive(0); }}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(a + 1, results.length - 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
              if (e.key === 'Enter' && results[active]) go(results[active].path);
              if (e.key === 'Escape') onClose();
            }}
            placeholder="Jump to…"
            className="h-12 flex-1 bg-transparent outline-none"
          />
        </div>
        <div className="max-h-80 overflow-y-auto p-1.5">
          {results.map((r, i) => (
            <button
              key={r.path}
              onMouseEnter={() => setActive(i)}
              onClick={() => go(r.path)}
              className={cx('flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left', i === active && 'bg-muted')}
            >
              <r.icon size={16} className="text-ink-3" />
              <span className="flex-1">{r.label}</span>
              <span className="text-[12px] text-ink-3">{r.group}</span>
            </button>
          ))}
          {!results.length && <div className="px-3 py-6 text-center text-ink-3">No matches</div>}
        </div>
      </div>
    </div>
  );
};

const AppShell: React.FC = () => {
  const { settings, update } = useSettings();
  const { user, signOut } = useAuth();
  const { isBlackMode, deactivateBlackMode } = useBlackMode();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('app:nav-collapsed') === '1');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const trial = useTrial();
  // Sidebar sections the user has folded away, remembered per browser.
  const [closed, setClosed] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('app:nav-closed') || '[]'); } catch { return []; }
  });
  const toggleGroup = (label: string) => setClosed(list => {
    const next = list.includes(label) ? list.filter(l => l !== label) : [...list, label];
    try { localStorage.setItem('app:nav-closed', JSON.stringify(next)); } catch { /* storage blocked */ }
    return next;
  });

  useEffect(() => setMobileOpen(false), [location.pathname]);
  useEffect(() => {
    try { localStorage.setItem('app:nav-collapsed', collapsed ? '1' : '0'); } catch { /* ignore */ }
  }, [collapsed]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearchOpen(true); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); setCollapsed(c => !c); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Longest match wins, so /subcontracting/rejection is not taken for /subcontracting.
  const current = ALL_ITEMS.filter(i => location.pathname.startsWith(i.path)).sort((a, b) => b.path.length - a.path.length)[0];
  // Name the browser tab after the open page, so several open tabs can be told apart.
  useEffect(() => {
    document.title = current ? `${current.label} · ${settings.companyName}` : settings.companyName;
  }, [current, settings.companyName]);
  const logout = () => {
    if (isBlackMode) deactivateBlackMode();
    signOut();
    navigate('/login');
  };

  // First sign-in on this browser: the welcome tour, then the AI showcase once. After that, both open only on request.
  const who = user?.email || (isBlackMode ? 'owner' : '');
  const tourSeen = useMemo(() => seenFlag('tour:done', who), [who]);
  const aiSeen = useMemo(() => seenFlag('ai:shown', who), [who]);
  // Worked out once per sign-in, so it stays true while the welcome is on screen.
  const firstRun = useMemo(() => !!who && !(tourSeen.get() && aiSeen.get()), [who, tourSeen, aiSeen]);
  const [welcomed, setWelcomed] = useState(false);
  const welcoming = firstRun && !welcomed && !trial.ended;
  useEffect(() => {
    if (!firstRun || trial.ended) return;
    const id = window.setTimeout(() => {
      if (!tourSeen.get()) setTourOpen(true);
      else if (!aiSeen.get()) { aiSeen.set(); setAiOpen(true); }
    }, 700);
    return () => window.clearTimeout(id);
  }, [firstRun, trial.ended, tourSeen, aiSeen]);
  const closeTour = () => {
    setTourOpen(false);
    const first = !tourSeen.get();
    tourSeen.set();
    if (first && !aiSeen.get()) { aiSeen.set(); window.setTimeout(() => setAiOpen(true), 350); }
    else setWelcomed(true);
  };
  const closeAi = () => { setAiOpen(false); setWelcomed(true); };
  const openHelp = () => {
    const route = helpFor(location.pathname)?.path;
    if (route) hints.mark(route);
    setHelpOpen(true);
  };
  // From the help drawer: let it slide away before the next overlay comes in.
  const fromHelp = (open: () => void) => () => { setHelpOpen(false); window.setTimeout(open, 220); };

  if (trial.ended) return <TrialEnded onSignOut={logout} />;

  const sidebar = (
    <aside
      className={cx(
        'flex h-full flex-col border-r border-line bg-surface transition-[width] duration-200',
        collapsed ? 'lg:w-[68px]' : 'lg:w-[248px]',
        'w-[260px]',
      )}
    >
      <NavLink to="/dashboard" className={cx('flex h-14 shrink-0 items-center gap-2.5 border-b border-line px-4', collapsed && 'lg:justify-center lg:px-0')}>
        <Logo />
        <div className={cx('min-w-0', collapsed && 'lg:hidden')}>
          <div className="truncate text-[14px] font-semibold leading-tight">{settings.companyName}</div>
          <div className="truncate text-[11px] text-ink-3">{settings.tagline}</div>
        </div>
      </NavLink>
      <nav className="nav-scroll flex-1 overflow-y-auto px-2.5 py-3">
        {NAV.map(group => {
          // The icon rail always shows everything; the open page's section never hides.
          const folded = closed.includes(group.label);
          const open = collapsed || !folded;
          const hasCurrent = group.items.some(i => i.path === current?.path);
          return (
          <div key={group.label} className="mb-2">
            <button onClick={() => toggleGroup(group.label)} aria-expanded={open}
              className={cx('group flex w-full items-center justify-between rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink-3 transition-colors hover:text-ink-2', collapsed && 'lg:hidden')}>
              <span className="flex items-center gap-1.5">{group.label}{folded && hasCurrent && <i className="h-1.5 w-1.5 rounded-full bg-accent" />}</span>
              <ChevronDown size={13} className={cx('opacity-0 transition-[transform,opacity] duration-200 group-hover:opacity-100', folded && '-rotate-90 opacity-100')} />
            </button>
            {collapsed && <div className="mx-2 mb-2 hidden h-px bg-line lg:block" />}
            <Reveal open={open}>
            {group.items.map(item => (
              <NavLink
                key={item.path}
                to={item.path}
                end={ALL_ITEMS.some(o => o.path !== item.path && o.path.startsWith(`${item.path}/`))}
                title={item.label}
                className={({ isActive }) => cx(
                  'flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13.5px] transition-colors',
                  isActive ? 'bg-accent-soft font-medium text-accent' : 'text-ink-2 hover:bg-muted hover:text-ink',
                  collapsed && 'lg:justify-center',
                )}
              >
                <item.icon size={17} className="shrink-0" />
                <span className={cx('truncate', collapsed && 'lg:hidden')}>{item.label}</span>
                {item.ai && (
                  <span title="Uses face recognition" className={cx('ai-pill ml-auto inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 text-[9.5px] font-bold leading-[15px] tracking-wide', collapsed && 'lg:hidden')}>
                    <AiIcon size={10} live={false} /><span className="ai-text">AI</span>
                  </span>
                )}
              </NavLink>
            ))}
            </Reveal>
          </div>
          );
        })}
      </nav>
      <a href="https://codelixitsolutions.com" target="_blank" rel="noreferrer" title="Codelix IT Solutions"
        className={cx('flex shrink-0 items-center gap-2 border-t border-line px-4 py-2.5 text-ink-3 transition-colors hover:text-ink', collapsed && 'lg:justify-center lg:px-0')}>
        <span className={cx('text-[10.5px] uppercase tracking-wider', collapsed && 'lg:hidden')}>Powered by</span>
        <CodelixLogo compact className={cx('h-[18px] text-ink', collapsed && 'lg:hidden')} />
        <CodelixMark className={cx('hidden h-5 w-auto', collapsed && 'lg:block')} />
      </a>
    </aside>
  );

  return (
    <div className="app-root flex h-screen flex-col overflow-hidden">
      <TrialRibbon trial={trial} />
      <div className="flex min-h-0 flex-1">
      <div className="hidden min-h-0 lg:flex">{sidebar}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fade-in absolute inset-0 bg-black/30" onClick={() => setMobileOpen(false)} />
          <div className="slide-right relative">{sidebar}</div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-surface px-3 sm:gap-3 sm:px-4">
          <button className="rounded-md p-1.5 text-ink-2 hover:bg-muted lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={18} /></button>
          <NavLink to="/dashboard" className="shrink-0 lg:hidden" aria-label={settings.companyName}><Logo size={28} /></NavLink>
          <button className="hidden rounded-md p-1.5 text-ink-2 hover:bg-muted lg:block" onClick={() => setCollapsed(c => !c)} title="Toggle sidebar (Ctrl+B)">
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <div className="hidden min-w-0 truncate text-[13px] text-ink-3 sm:block">
            {current ? <>{current.group} <span className="mx-1">/</span> <span className="text-ink">{current.label}</span></> : null}
          </div>
          <button
            onClick={() => setSearchOpen(true)}
            aria-label="Search modules"
            className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-line bg-bg text-[13px] text-ink-3 sm:w-full sm:max-w-[240px] sm:shrink sm:justify-start sm:px-3"
          >
            <Search size={15} /> <span className="hidden flex-1 text-left sm:block">Search modules</span>
            <kbd className="hidden rounded border border-line px-1.5 font-sans text-[11px] md:inline">{isMac ? '⌘ K' : 'Ctrl K'}</kbd>
          </button>
          <SyncStatus />
          <div className="relative shrink-0">
            <button onClick={openHelp} title="How this works" aria-label="How this works"
              className="flex h-8 items-center gap-1.5 rounded-lg border border-line px-2 text-[13px] font-medium text-ink-2 transition-colors hover:bg-muted hover:text-ink">
              <HelpCircle size={16} /> <span className="hidden lg:inline">How this works</span>
            </button>
            <HelpHint pathname={location.pathname} paused={welcoming || helpOpen || tourOpen || aiOpen || searchOpen || mobileOpen} onOpen={openHelp} />
          </div>
          <button onClick={() => setAiOpen(true)} title="Built with AI" aria-label="Built with AI"
            className="ai-pill flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2 text-[13px] font-semibold xl:px-2.5">
            <AiIcon size={18} /> <span className="ai-text hidden xl:inline">Built with AI</span>
          </button>
          <button className="rounded-md p-1.5 text-ink-2 hover:bg-muted" onClick={() => update({ dark: !settings.dark })}
            title={settings.dark ? 'Switch to light theme' : 'Switch to dark theme'} aria-label="Toggle theme">
            {settings.dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <UserMenu
            name={user?.email || (isBlackMode ? 'Owner' : 'User')}
            detail={`Signed in to ${settings.companyName}`}
            onSignOut={logout}
          />
        </header>

        <main className="flex-1 overflow-y-auto">
          <div key={location.pathname} className="page-in mx-auto max-w-[1400px] p-4 sm:p-6"><PageBoundary><Outlet /></PageBoundary></div>
        </main>
      </div>
      </div>
      <CommandSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      <HelpDrawer open={helpOpen} pathname={location.pathname} onClose={() => setHelpOpen(false)}
        onTour={fromHelp(() => setTourOpen(true))} onAi={fromHelp(() => setAiOpen(true))} />
      <WelcomeTour open={tourOpen} onClose={closeTour} />
      <AiShowcase open={aiOpen} onClose={closeAi} />
      <Toaster />
    </div>
  );
};

export default AppShell;
