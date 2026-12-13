import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { ArrowRight, BookOpen, Lightbulb, PlayCircle, X } from 'lucide-react';
import { AiIcon } from '../brand';
import { ALL_ITEMS, EVERY_ITEM } from '../nav';
import { Drawer, cx } from '../ui';
import { HELP, HELP_UI, helpFor, type Lang } from './helpContent';
import { hints, useLang } from './lang';
import { Scene, sceneFor } from './scenes';

/** English / ગુજરાતી switch. The choice is remembered and shared by the drawer, the tour and the AI showcase. */
export const LangToggle: React.FC<{ className?: string }> = ({ className }) => {
  const [lang, setLang] = useLang();
  const options: { id: Lang; label: string }[] = [{ id: 'en', label: 'English' }, { id: 'gu', label: 'ગુજરાતી' }];
  return (
    <div role="group" aria-label="Language" className={cx('inline-flex shrink-0 rounded-lg bg-muted p-0.5', className)}>
      {options.map(o => (
        <button key={o.id} onClick={() => setLang(o.id)} aria-pressed={lang === o.id} lang={o.id}
          className={cx('rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-colors', o.id === 'gu' && 'gu',
            lang === o.id ? 'bg-surface text-ink shadow-sm' : 'text-ink-3 hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  );
};

const VISIBLE = new Set(ALL_ITEMS.map(i => i.path));

/** "How this works" for the open page: what it is for, the steps, a tip and the related modules. */
export const HelpDrawer: React.FC<{
  open: boolean; pathname: string; onClose: () => void; onTour: () => void; onAi: () => void;
}> = ({ open, pathname, onClose, onTour, onAi }) => {
  const [lang] = useLang();
  const found = helpFor(pathname);
  const item = found && EVERY_ITEM.find(i => i.path === found.path);
  const Icon = item?.icon ?? BookOpen;
  const tx = (l: { en: string; gu: string }) => l[lang];
  // Modules taken off the sidebar are not advertised from here either.
  const related = (found?.entry.connects ?? []).filter(p => VISIBLE.has(p) && HELP[p]);
  const heading = 'mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-3';

  return (
    <Drawer open={open} title={HELP_UI.heading[lang]} onClose={onClose}>
      <div lang={lang} className={cx(lang === 'gu' && 'gu')}>
        <div className="mb-5 flex justify-end"><LangToggle /></div>

        {found ? (
          <>
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Icon size={20} /></span>
              <div className="min-w-0">
                <h3 className="text-[17px] font-semibold leading-snug">{tx(found.entry.title)}</h3>
                <p className="mt-1 text-ink-2">{tx(found.entry.purpose)}</p>
              </div>
            </div>

            <Scene key={found.path} id={sceneFor(found.path)} lang={lang} className="mt-4" />

            <h4 className={cx(heading, 'mt-6')}>{tx(HELP_UI.steps)}</h4>
            <ol className="space-y-3">
              {found.entry.steps.map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="mt-px grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-[12px] font-semibold text-accent-fg">{i + 1}</span>
                  <span className="min-w-0 leading-relaxed">{tx(s)}</span>
                </li>
              ))}
            </ol>

            <div className="mt-5 flex gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5">
              <Lightbulb size={18} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="min-w-0">
                <div className="text-[12px] font-semibold text-amber-700 dark:text-amber-400">{tx(HELP_UI.tip)}</div>
                <div className="mt-0.5 leading-relaxed">{tx(found.entry.tip)}</div>
              </div>
            </div>

            {related.length > 0 && (
              <>
                <h4 className={cx(heading, 'mt-6')}>{tx(HELP_UI.connects)}</h4>
                <div className="flex flex-wrap gap-2">
                  {related.map(p => {
                    const nav = EVERY_ITEM.find(i => i.path === p);
                    const RelIcon = nav?.icon ?? ArrowRight;
                    return (
                      <NavLink key={p} to={p} onClick={onClose}
                        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[13px] text-ink-2 transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent">
                        <RelIcon size={14} /> {lang === 'gu' ? HELP[p].title.gu : nav?.label ?? HELP[p].title.en}
                      </NavLink>
                    );
                  })}
                </div>
              </>
            )}
          </>
        ) : (
          <p className="py-8 text-center text-ink-3">{tx(HELP_UI.none)}</p>
        )}

        <div className="mt-7 space-y-2 border-t border-line pt-5">
          {[
            { icon: PlayCircle, label: HELP_UI.tour, hint: HELP_UI.tourHint, run: onTour },
            { icon: AiIcon, label: HELP_UI.ai, hint: HELP_UI.aiHint, run: onAi },
          ].map(a => (
            <button key={a.label.en} onClick={a.run}
              className="group flex w-full items-center gap-3 rounded-xl border border-line p-3 text-left transition-colors hover:border-accent hover:bg-accent-soft">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-muted text-ink-2 group-hover:bg-surface group-hover:text-accent"><a.icon size={18} /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{tx(a.label)}</span>
                <span className="block text-[12.5px] text-ink-3">{tx(a.hint)}</span>
              </span>
              <ArrowRight size={16} className="shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
            </button>
          ))}
        </div>
      </div>
    </Drawer>
  );
};

const HINT_DELAY_MS = 900;
const HINT_STAY_MS = 14_000;

/**
 * A small pointer under the "How this works" button, shown the first time each module is opened.
 * It goes away on its own, never returns for that module, and can be turned off for good.
 * Render it inside a `relative` box that wraps the button.
 */
export const HelpHint: React.FC<{ pathname: string; paused: boolean; onOpen: () => void }> = ({ pathname, paused, onOpen }) => {
  const [lang] = useLang();
  const route = helpFor(pathname)?.path;
  const [shown, setShown] = useState<string | null>(null);
  // Covered by an overlay (the help drawer itself, search, the menu) or left behind by a page change:
  // the hint is over. Without this it came back when the overlay closed and then never timed out.
  if (shown && (paused || shown !== route)) setShown(null);

  useEffect(() => {
    if (!route || paused || hints.off() || hints.seen(route)) return;
    const show = window.setTimeout(() => { hints.mark(route); setShown(route); }, HINT_DELAY_MS);
    const hide = window.setTimeout(() => setShown(null), HINT_DELAY_MS + HINT_STAY_MS);
    return () => { window.clearTimeout(show); window.clearTimeout(hide); };
  }, [route, paused]);

  // `shown` names the route it was raised for, so it is gone as soon as the page changes or an overlay opens.
  if (!route || paused || shown !== route) return null;
  const close = () => setShown(null);
  return (
    <div role="note" lang={lang}
      className={cx('menu-down absolute right-0 top-full z-40 mt-2.5 w-[250px] max-w-[calc(100vw-1.5rem)] rounded-xl border border-line bg-surface p-3 text-left shadow-[0_18px_50px_-12px_rgb(15_23_42/.28)]',
        // On a phone the button sits mid-header, so the note is pinned to the screen's right edge instead of the button's.
        'max-sm:-right-[92px]', lang === 'gu' && 'gu')}>
      <i className="absolute -top-[5px] right-3.5 h-2.5 w-2.5 rotate-45 border-l border-t border-line bg-surface max-sm:right-[106px]" />
      <div className="flex items-start gap-2">
        <span className="min-w-0 flex-1 text-[13px] leading-snug">{HELP_UI.hint[lang]}</span>
        <button onClick={close} aria-label="Close" className="-mr-1 -mt-1 shrink-0 rounded-md p-1 text-ink-3 hover:bg-muted hover:text-ink"><X size={14} /></button>
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <button onClick={() => { close(); onOpen(); }}
          className="inline-flex h-7 items-center rounded-lg bg-accent px-2.5 text-[12.5px] font-medium text-accent-fg hover:brightness-110">
          {HELP_UI.hintOpen[lang]}
        </button>
        <button onClick={() => { hints.turnOff(); close(); }} className="text-[12px] text-ink-3 underline-offset-2 hover:text-ink hover:underline">
          {HELP_UI.hintOff[lang]}
        </button>
      </div>
    </div>
  );
};
