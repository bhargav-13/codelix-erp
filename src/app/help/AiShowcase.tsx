import React from 'react';
import { NavLink } from 'react-router-dom';
import { ArrowRight, Code2, FileScan, MessageCircle, Mic, ScanFace, TrendingUp, X, type LucideIcon } from 'lucide-react';
import { AiIcon } from '../brand';
import { PRODUCT_NAME } from '../settings';
import { Modal, cx } from '../ui';
import { LangToggle } from './HelpDrawer';
import type { L } from './helpContent';
import { useLang } from './lang';
import { Scene, type SceneId } from './scenes';
import { TRIAL_CONTACT } from './trial';

/**
 * "Built with AI": an honest account of where AI is used.
 *
 * Two lists that must never be mixed up:
 *  LIVE     — works in this build today. Add an item only when the feature really runs.
 *  ROADMAP  — built to order, not in this build. Always rendered under "Available on request"
 *             with a "Not in this trial" tag.
 */
const t = (en: string, gu: string): L => ({ en, gu });

interface Item { icon: LucideIcon; title: L; body: L; scene?: SceneId; links?: { to: string; label: L }[] }

const LIVE: Item[] = [
  {
    icon: ScanFace,
    title: t('Face-recognition attendance', 'ચહેરો ઓળખીને હાજરી'),
    scene: 'face',
    body: t(
      'At the Face kiosk a neural network runs inside the browser. It matches the face at the camera with the enrolled employee and records the punch. The matching happens on the device itself: camera frames are not uploaded.',
      'Face kiosk પર એક ન્યુરલ નેટવર્ક બ્રાઉઝરની અંદર જ ચાલે છે. તે કેમેરા સામેના ચહેરાને નોંધાયેલા કર્મચારી સાથે મેળવે છે અને પંચ નોંધે છે. આ ઓળખ ડિવાઇસ પર જ થાય છે: કેમેરાની તસવીરો અપલોડ થતી નથી.',
    ),
    links: [
      { to: '/hr/kiosk', label: t('Open Face kiosk', 'Face kiosk ખોલો') },
      { to: '/hr/employees', label: t('Enrol faces', 'ચહેરા નોંધો') },
    ],
  },
  {
    icon: Code2,
    title: t('Engineered with AI-assisted development', 'AI ની મદદથી બનેલું સોફ્ટવેર'),
    body: t(
      `${PRODUCT_NAME} is built by our engineers using AI-assisted development. What that means for you: a custom change — a new report, an extra field, your own bill format — can be delivered fast.`,
      `${PRODUCT_NAME} અમારા એન્જિનિયરો AI ની મદદથી બનાવે છે. તમારા માટે તેનો અર્થ: તમારી જરૂર પ્રમાણેનો ફેરફાર — નવો રિપોર્ટ, વધારાનું ખાનું, તમારું પોતાનું બિલ ફોર્મેટ — ઝડપથી મળી શકે છે.`,
    ),
  },
];

const ROADMAP: Item[] = [
  {
    icon: FileScan,
    title: t('Bill and invoice scanning', 'બિલ અને Invoice સ્કેન'),
    body: t(
      'Photograph a purchase bill or invoice and get a filled-in entry to check and save.',
      'ખરીદી બિલ કે Invoice નો ફોટો પાડો અને ભરેલી એન્ટ્રી મેળવો — તપાસીને સેવ કરો.',
    ),
  },
  {
    icon: MessageCircle,
    title: t('WhatsApp assistant for order status', 'Order સ્ટેટસ માટે WhatsApp સહાયક'),
    body: t(
      'Customers ask about their order on WhatsApp and get the answer from your ERP data.',
      'ગ્રાહક WhatsApp પર પોતાના Order વિશે પૂછે અને જવાબ તમારા ERP ડેટામાંથી મળે.',
    ),
  },
  {
    icon: TrendingUp,
    title: t('Demand and reorder suggestions', 'માંગ અને ફરી ખરીદીનાં સૂચન'),
    body: t(
      'Suggestions on what to make and what to buy next, from your sales and stock history.',
      'તમારા વેચાણ અને Stock ના ઇતિહાસ પરથી સૂચન — હવે શું બનાવવું અને શું ખરીદવું.',
    ),
  },
  {
    icon: Mic,
    title: t('Gujarati voice entry', 'ગુજરાતીમાં બોલીને એન્ટ્રી'),
    body: t(
      'Speak an entry in Gujarati instead of typing it.',
      'ટાઇપ કરવાને બદલે ગુજરાતીમાં બોલીને એન્ટ્રી કરો.',
    ),
  },
];

const UI = {
  title: t('Built with AI', 'AI સાથે બનેલું'),
  subtitle: t(
    `Where AI is used in ${PRODUCT_NAME} today — and what is not part of this trial.`,
    `${PRODUCT_NAME} માં આજે AI ક્યાં વપરાય છે — અને આ ટ્રાયલમાં શું નથી.`,
  ),
  live: t('In this trial', 'આ ટ્રાયલમાં'),
  liveTag: t('Working now', 'અત્યારે ચાલુ'),
  roadmap: t('Available on request', 'માંગવાથી ઉપલબ્ધ'),
  roadmapNote: t(
    'These are not in this trial and do not work here. Each one is built to order for your way of working.',
    'આ સુવિધાઓ આ ટ્રાયલમાં નથી અને અહીં કામ કરતી નથી. દરેક સુવિધા તમારી કામ કરવાની રીત પ્રમાણે ઓર્ડરથી બનાવાય છે.',
  ),
  roadmapTag: t('Not in this trial', 'આ ટ્રાયલમાં નથી'),
  ask: t('To ask for one, contact', 'મંગાવવા માટે સંપર્ક કરો:'),
  close: t('Close', 'બંધ કરો'),
};

export const AiShowcase: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const [lang] = useLang();
  const heading = 'text-[11px] font-semibold uppercase tracking-wider';
  return (
    <Modal open={open} onClose={onClose} className="max-w-2xl">
      <div lang={lang} className={cx('-m-5 max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl p-5', lang === 'gu' && 'gu')}>
        <div className="ai-hero -mx-5 -mt-5 px-5 pb-4 pt-5 text-white">
          <div className="flex items-start gap-3.5">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white shadow-[0_10px_30px_-8px_rgb(139_92_246/.8)]"><AiIcon size={36} /></span>
            <div className="min-w-0 flex-1 pt-0.5">
              <h2 className="text-[21px] font-semibold leading-tight">{UI.title[lang]}</h2>
              <p className="mt-1 text-[13.5px] text-white/75">{UI.subtitle[lang]}</p>
            </div>
            <button onClick={onClose} title={UI.close[lang]} aria-label={UI.close[lang]} className="-mr-1 -mt-1 shrink-0 rounded-md p-1.5 text-white/70 hover:bg-white/15 hover:text-white"><X size={18} /></button>
          </div>
        </div>
        <div className="mt-3 flex justify-end"><LangToggle /></div>

        <div className={cx(heading, 'mb-2 mt-2 text-emerald-600 dark:text-emerald-400')}>{UI.live[lang]}</div>
        <div className="space-y-3">
          {LIVE.map(f => (
            <div key={f.title.en} className={cx('rounded-xl border border-line p-4', f.scene ? 'grid gap-4 sm:grid-cols-[1fr_1.05fr] sm:items-center' : 'flex gap-3')}>
              {f.scene
                ? <Scene id={f.scene} lang={lang} />
                : <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent"><f.icon size={18} /></span>}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{f.title[lang]}</h3>
                  <span className="rounded-md bg-emerald-500/12 px-1.5 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">{UI.liveTag[lang]}</span>
                </div>
                <p className="mt-1 leading-relaxed text-ink-2">{f.body[lang]}</p>
                {f.links && (
                  <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1">
                    {f.links.map(l => (
                      <NavLink key={l.to} to={l.to} onClick={onClose} className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline">
                        {l.label[lang]} <ArrowRight size={14} />
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 border-t border-dashed border-line pt-5">
          <div className={cx(heading, 'text-ink-3')}>{UI.roadmap[lang]}</div>
          <p className="mt-1 text-[13px] text-ink-2">{UI.roadmapNote[lang]}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {ROADMAP.map(f => (
              <div key={f.title.en} className="rounded-xl border border-dashed border-line bg-muted/50 p-3.5">
                <div className="flex items-start gap-2.5">
                  <f.icon size={17} className="mt-0.5 shrink-0 text-ink-3" />
                  <div className="min-w-0">
                    <h3 className="text-[13.5px] font-medium leading-snug">{f.title[lang]}</h3>
                    <span className="mt-1 inline-block rounded-md bg-surface px-1.5 py-0.5 text-[11px] font-medium text-ink-3">{UI.roadmapTag[lang]}</span>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">{f.body[lang]}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[13px] text-ink-3">{UI.ask[lang]} <span className="font-medium text-ink-2">{TRIAL_CONTACT}</span></p>
        </div>
      </div>
    </Modal>
  );
};
