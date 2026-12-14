import React, { useEffect, useState } from 'react';
import {
  Check, Cloud, Cog, Factory, HelpCircle, IndianRupee, Laptop, Lock, MousePointer2, Package, Plus, Receipt, ShoppingCart,
  Smartphone, TriangleAlert, Truck, User, Wrench,
} from 'lucide-react';
import { cx } from '../ui';
import type { L, Lang } from './helpContent';

/**
 * Guide scenes: small looping pictures that show how a part of the ERP works, used in the welcome
 * tour, the "How this works" drawer and the AI page. Each one is a few plain boxes moved by a
 * phase counter, so it is light, follows the theme and needs no video file.
 */
export type SceneId = 'flow' | 'stock' | 'jobwork' | 'face' | 'money' | 'form' | 'sync' | 'help';

const t = (en: string, gu: string): L => ({ en, gu });

/** Steps 0..count-1 round and round. With reduced motion it rests on the last step. */
function usePhase(count: number, ms: number) {
  const [p, setP] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setP(count - 1); return; }
    setP(0);
    const id = window.setInterval(() => setP(n => (n + 1) % count), ms);
    return () => window.clearInterval(id);
  }, [count, ms]);
  return p;
}

type View = React.FC<{ p: number }>;

const Pill: React.FC<{ tone: 'green' | 'red' | 'amber' | 'blue'; className?: string; children: React.ReactNode }> = ({ tone, className, children }) => (
  <span className={cx('scene-pop inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-semibold shadow-sm',
    tone === 'green' && 'bg-emerald-500 text-white', tone === 'red' && 'bg-rose-500 text-white',
    tone === 'amber' && 'bg-amber-500 text-white', tone === 'blue' && 'bg-accent text-accent-fg', className)}>{children}</span>
);

/* ------------------------------ Sales: order to payment ------------------------------ */
const FLOW = [
  { icon: ShoppingCart, label: 'Order' }, { icon: Truck, label: 'Dispatch' }, { icon: Receipt, label: 'Invoice' }, { icon: IndianRupee, label: 'Payment' },
];
const FlowView: View = ({ p }) => (
  <div className="absolute inset-x-6 top-[26px] sm:inset-x-10">
    <div className="relative flex justify-between">
      <div className="absolute left-6 right-6 top-[22px] h-[3px] rounded-full bg-line">
        <div className="scene-t h-full rounded-full bg-accent" style={{ width: `${(Math.min(p, 3) / 3) * 100}%` }} />
      </div>
      {FLOW.map((s, i) => {
        const on = p === i, done = p > i;
        return (
          <div key={s.label} className="relative flex w-12 flex-col items-center gap-2">
            <span className={cx('scene-t relative grid h-12 w-12 place-items-center rounded-2xl border',
              on ? 'scale-110 border-accent bg-accent text-accent-fg shadow-[0_10px_24px_-8px_var(--accent)]'
                : done ? 'border-accent/40 bg-surface text-accent' : 'border-line bg-surface text-ink-3')}>
              <s.icon size={20} />
              {done && <span className="scene-pop absolute -right-1.5 -top-1.5 grid h-[18px] w-[18px] place-items-center rounded-full bg-emerald-500 text-white ring-2 ring-surface"><Check size={11} strokeWidth={3.5} /></span>}
            </span>
            <span className={cx('scene-t text-[11px] font-medium', on || done ? 'text-ink' : 'text-ink-3')}>{s.label}</span>
          </div>
        );
      })}
    </div>
  </div>
);

/* ------------------------------ Inventory: stock rises and falls ------------------------------ */
const BINS = [
  { label: 'Brass rod', levels: [42, 82, 82, 82] },
  { label: 'Valves', levels: [74, 74, 40, 40] },
  { label: 'Nuts', levels: [16, 16, 16, 16] },
];
const StockView: View = ({ p }) => (
  <div className="absolute inset-x-0 top-[18px] flex justify-center gap-8">
    {BINS.map((b, i) => {
      const low = i === 2 && p >= 3;
      return (
        <div key={b.label} className="relative flex flex-col items-center gap-1.5">
          <div className="absolute -top-2.5 left-1/2 z-10 -translate-x-1/2">
            {i === 0 && p === 1 && <Pill tone="green">+ 500 kg</Pill>}
            {i === 1 && p === 2 && <Pill tone="red">− 120 pcs</Pill>}
            {low && <Pill tone="amber"><TriangleAlert size={10} /> Low</Pill>}
          </div>
          <div className={cx('scene-t flex h-[78px] w-11 items-end overflow-hidden rounded-xl border bg-surface', low ? 'border-amber-500' : 'border-line')}>
            <div className={cx('scene-t w-full rounded-t-md', low ? 'bg-amber-500' : 'bg-accent')} style={{ height: `${b.levels[p]}%`, opacity: low ? 1 : 0.85 }} />
          </div>
          <span className="text-[11px] font-medium text-ink-2">{b.label}</span>
        </div>
      );
    })}
  </div>
);

/* ------------------------------ Production: out to the contractor and back ------------------------------ */
const JobWorkView: View = ({ p }) => {
  const away = p === 1;
  return (
    <div className="absolute inset-x-5 top-[22px] sm:inset-x-9">
      <div className="relative flex items-start justify-between">
        <div className="absolute left-14 right-14 top-[25px] border-t-2 border-dashed border-line" />
        {[{ icon: Factory, label: 'Your factory' }, { icon: Wrench, label: 'Contractor' }].map((s, i) => (
          <div key={s.label} className="relative z-10 flex w-[72px] flex-col items-center gap-1.5">
            <span className="scene-tile relative grid h-[52px] w-[52px] place-items-center text-ink-2">
              <s.icon size={22} />
              {i === 1 && away && <Cog size={15} className="scene-gear absolute -right-1.5 -top-1.5 text-accent" />}
            </span>
            <span className="text-[11px] font-medium text-ink-2">{s.label}</span>
          </div>
        ))}
        <div className="scene-t absolute top-[9px] z-20 -ml-[17px]" style={{ left: away ? 'calc(100% - 86px)' : '86px', transitionDuration: '.9s' }}>
          <span className="relative grid h-[34px] w-[34px] place-items-center rounded-lg bg-accent text-accent-fg shadow-[0_8px_18px_-6px_var(--accent)]">
            <Package size={17} />
            <span key={p >= 2 ? 'b' : 'a'} className="scene-pop absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-ink px-1.5 text-[9.5px] font-semibold leading-[14px] text-surface">{p >= 2 ? '480' : '500'}</span>
          </span>
        </div>
      </div>
      <div className="mt-1.5 flex h-5 justify-center gap-2">
        {p >= 3 && <><Pill tone="red">Rejected 20</Pill><Pill tone="green">Job pay ₹2,400</Pill></>}
      </div>
    </div>
  );
};

/* ------------------------------ People: face attendance ------------------------------ */
const DOTS = [[30, 34], [70, 34], [50, 52], [36, 70], [64, 70]];
const FaceView: View = ({ p }) => {
  const matched = p >= 2;
  return (
    <div className="absolute inset-x-0 top-[18px] flex items-center justify-center gap-4 sm:gap-6">
      <div className={cx('scene-t relative grid h-[88px] w-[88px] place-items-center rounded-2xl border-2 bg-surface', matched ? 'border-emerald-500 text-emerald-500' : 'border-accent/50 text-accent')}>
        <User size={50} strokeWidth={1.4} className="text-ink-3" />
        {!matched && <i className="scan-line" />}
        {p >= 1 && DOTS.map(([x, y], i) => (
          <i key={i} className="scene-pop absolute h-1.5 w-1.5 rounded-full bg-current" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 70}ms`, margin: -3 }} />
        ))}
        {matched && <span className="scene-pop absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-emerald-500 text-white ring-2 ring-surface"><Check size={14} strokeWidth={3.5} /></span>}
      </div>
      <div className="scene-tile w-[150px] p-2.5">
        {matched ? (
          <div key="ok" className="fade-in">
            <div className="flex items-center gap-1.5 text-[12.5px] font-semibold"><i className="h-2 w-2 rounded-full bg-emerald-500" /> Ramesh Patel</div>
            <div className="mt-1 text-[11px] text-ink-3">Machine shop</div>
            <div className="mt-2 flex items-center justify-between rounded-lg bg-emerald-500/12 px-2 py-1 text-[11.5px] font-semibold text-emerald-600 dark:text-emerald-400"><span>IN</span><span>9:02 am</span></div>
          </div>
        ) : (
          <div key={p} className="fade-in">
            <div className="text-[12.5px] font-semibold">{p === 0 ? 'Looking for a face' : 'Matching'}</div>
            <div className="mt-2 space-y-1.5">
              {[80, 55, 68].map((w, i) => <div key={i} className="skeleton h-2 rounded-full" style={{ width: `${w}%` }} />)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ------------------------------ Accounts: the cash book ------------------------------ */
const MoneyView: View = ({ p }) => (
  <div className="absolute inset-x-0 top-[14px] flex justify-center">
    <div className="scene-tile w-[240px] overflow-hidden text-[11.5px]">
      {[
        { show: true, label: 'Receipt · Shree Brass', amt: '+ ₹12,000', cls: 'text-emerald-600 dark:text-emerald-400' },
        { show: p >= 1, label: 'Expense · Transport', amt: '− ₹3,500', cls: 'text-rose-600 dark:text-rose-400' },
      ].map(r => (
        <div key={r.label} className={cx('scene-t flex items-center justify-between border-b border-line px-3 py-[7px]', r.show ? 'opacity-100' : 'translate-y-1 opacity-0')}>
          <span className="text-ink-2">{r.label}</span><span className={cx('font-semibold tabular-nums', r.cls)}>{r.amt}</span>
        </div>
      ))}
      <div className={cx('scene-t flex items-center justify-between px-3 py-2', p >= 2 ? 'bg-accent text-accent-fg' : 'bg-muted')}>
        <span className="flex items-center gap-1.5 font-medium">{p >= 3 && <Lock size={12} className="scene-pop" />}{p >= 3 ? 'Day closed' : 'Balance'}</span>
        <span key={p >= 1 ? 'b' : 'a'} className="fade-in text-[13px] font-bold tabular-nums">{p >= 1 ? '₹8,500' : '₹12,000'}</span>
      </div>
    </div>
  </div>
);

/* ------------------------------ Any register: add, fill, save ------------------------------ */
const FormView: View = ({ p }) => (
  <div className="absolute inset-x-4 top-[14px] flex justify-center gap-3">
    <div className="scene-tile relative w-[46%] max-w-[190px] p-2">
      <div className="mb-1.5 flex items-center justify-between">
        <div className="h-2 w-10 rounded-full bg-line" />
        <span className={cx('inline-flex items-center gap-0.5 rounded-md bg-accent px-1.5 py-[3px] text-[10px] font-semibold text-accent-fg', p === 0 && 'scene-click')}><Plus size={10} strokeWidth={3} /> New</span>
      </div>
      {[0, 1, 2].map(i => {
        const fresh = i === 0 && p >= 3;
        return (
          <div key={i} className={cx('scene-t mt-1 flex items-center gap-1.5 rounded-md px-1.5 py-[5px]', fresh ? 'bg-accent-soft' : 'bg-muted', i === 0 && p < 3 && 'opacity-0')}>
            <i className={cx('h-1.5 w-1.5 rounded-full', fresh ? 'bg-accent' : 'bg-ink-3/50')} />
            <div className={cx('h-1.5 rounded-full', fresh ? 'bg-accent/60' : 'bg-line')} style={{ width: `${[62, 78, 50][i]}%` }} />
          </div>
        );
      })}
      <MousePointer2 size={16} className="scene-t absolute z-10 fill-ink text-surface drop-shadow" style={p === 0 ? { right: 10, top: 14 } : { right: -40, top: 70, opacity: 0 }} />
    </div>
    <div className={cx('scene-t scene-tile relative w-[46%] max-w-[190px] p-2', p >= 1 && p < 3 ? 'opacity-100' : 'translate-x-3 opacity-0')}>
      {[70, 45, 85].map((w, i) => (
        <div key={i} className="mb-1.5 h-[17px] rounded-md border border-line bg-surface px-1.5 py-[5px]">
          <div className="scene-t h-full rounded-full bg-ink-3/60" style={{ width: p >= 1 ? `${w}%` : '0%', transitionDelay: `${i * 180}ms` }} />
        </div>
      ))}
      <div className="flex justify-end">
        <span key={p} className={cx('rounded-md px-2 py-[3px] text-[10px] font-semibold', p >= 2 ? 'scene-click bg-emerald-500 text-white' : 'bg-accent text-accent-fg')}>{p >= 2 ? 'Saved' : 'Save'}</span>
      </div>
    </div>
  </div>
);

/* ------------------------------ Welcome: one entry, every device ------------------------------ */
const SyncView: View = ({ p }) => (
  <div className="absolute inset-x-6 top-[20px] sm:inset-x-12">
    <div className="relative flex items-start justify-between">
      <div className="absolute left-12 right-10 top-[27px] border-t-2 border-dashed border-line" />
      <i className={cx('scene-t absolute top-[22px] z-10 -ml-[6px] h-3 w-3 rounded-full bg-accent shadow-[0_0_0_4px_var(--accent-soft)]', p === 0 && 'opacity-0')}
        style={{ left: p <= 1 ? '50%' : 'calc(100% - 26px)', transitionDuration: '.8s' }} />
      {[
        { icon: Laptop, size: 54, label: 'Office', on: true },
        { icon: Cloud, size: 44, label: 'Server', on: p >= 1 },
        { icon: Smartphone, size: 46, label: 'Phone', on: p >= 2 },
      ].map((d, i) => (
        <div key={d.label} className="relative z-20 flex w-[70px] flex-col items-center">
          <span className={cx('scene-t grid h-[56px] place-items-center', d.on ? 'text-accent' : 'text-ink-3')}>
            <d.icon size={d.size} strokeWidth={1.3} className={i === 1 ? 'fill-surface' : undefined} />
          </span>
          <span className="text-[11px] font-medium text-ink-2">{d.label}</span>
          <div className="mt-1 h-5">
            {d.on && i !== 1 && <Pill tone="blue">New order</Pill>}
            {d.on && i === 1 && <Pill tone="green"><Check size={10} strokeWidth={3.5} /> Saved</Pill>}
          </div>
        </div>
      ))}
    </div>
  </div>
);

/* ------------------------------ Help: the guide on every screen ------------------------------ */
const HelpView: View = ({ p }) => (
  <div className="absolute inset-x-5 top-[14px] sm:inset-x-10">
    <div className="scene-tile relative h-[104px] overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-2.5 py-1.5">
        <div className="h-2 w-14 rounded-full bg-line" />
        <span className={cx('inline-flex items-center gap-1 rounded-md border px-1.5 py-[3px] text-[10px] font-semibold', p === 0 ? 'scene-click border-accent text-accent' : 'border-line text-ink-2')}>
          <HelpCircle size={11} /> How this works
        </span>
      </div>
      <div className="space-y-1.5 p-2.5">
        {[70, 52, 60].map((w, i) => <div key={i} className="h-2 rounded-full bg-muted" style={{ width: `${w * 0.55}%` }} />)}
      </div>
      <MousePointer2 size={16} className="scene-t absolute z-20 fill-ink text-surface drop-shadow" style={p === 0 ? { right: 28, top: 16 } : { right: 120, top: 80, opacity: 0 }} />
      <div className={cx('scene-t absolute inset-y-0 right-0 z-10 w-[46%] border-l border-line bg-surface p-2 shadow-[-10px_0_24px_-14px_rgb(15_23_42/.35)]', p >= 1 ? 'translate-x-0' : 'translate-x-full')}>
        {[0, 1, 2].map(i => {
          const on = p - 1 === i;
          return (
            <div key={i} className={cx('scene-t mb-1 flex items-center gap-1.5 rounded-md px-1 py-1', on && 'bg-accent-soft')}>
              <span className={cx('scene-t grid h-4 w-4 shrink-0 place-items-center rounded-full text-[9px] font-bold', on || p - 1 > i ? 'bg-accent text-accent-fg' : 'bg-muted text-ink-3')}>{i + 1}</span>
              <div className={cx('h-1.5 rounded-full', on ? 'bg-accent/60' : 'bg-line')} style={{ width: `${[78, 60, 70][i]}%` }} />
            </div>
          );
        })}
      </div>
    </div>
  </div>
);

const SCENES: Record<SceneId, { phases: number; ms: number; View: View; captions: L[] }> = {
  flow: { phases: 5, ms: 1300, View: FlowView, captions: [
    t('Take the Order', 'Order લો'), t('Dispatch it from Stock', 'Stock માંથી ડિસ્પેચ કરો'), t('The Invoice is made for you', 'Invoice આપોઆપ બને છે'),
    t('Payment received', 'Payment મળ્યું'), t('Order to payment, in one flow', 'Order થી Payment સુધી, એક જ પ્રવાહમાં'),
  ] },
  stock: { phases: 4, ms: 1500, View: StockView, captions: [
    t('Stock is counted for you', 'Stock ની ગણતરી આપોઆપ થાય છે'), t('A Purchase adds to Stock', 'Purchase થી Stock વધે છે'),
    t('A dispatch takes from Stock', 'ડિસ્પેચથી Stock ઘટે છે'), t('Low stock is flagged', 'ઓછો Stock તરત દેખાય છે'),
  ] },
  jobwork: { phases: 4, ms: 1600, View: JobWorkView, captions: [
    t('Send material to the contractor', 'કોન્ટ્રાક્ટરને માલ મોકલો'), t('The work is done outside', 'કામ બહાર થાય છે'),
    t('The material comes back', 'માલ પાછો આવે છે'), t('Rejection and job pay are worked out', 'રિજેક્શન અને મજૂરી ગણાઈ જાય છે'),
  ] },
  face: { phases: 4, ms: 1500, View: FaceView, captions: [
    t('Stand in front of the camera', 'કેમેરા સામે ઊભા રહો'), t('The face is matched on this device', 'ચહેરો આ ડિવાઇસ પર જ ઓળખાય છે'),
    t('Attendance is marked', 'હાજરી પુરાઈ ગઈ'), t('Attendance is marked', 'હાજરી પુરાઈ ગઈ'),
  ] },
  money: { phases: 4, ms: 1500, View: MoneyView, captions: [
    t('Note money coming in', 'આવક નોંધો'), t('Note money going out', 'ખર્ચ નોંધો'),
    t('The balance is always ready', 'બેલેન્સ હંમેશાં તૈયાર'), t('Close the day', 'દિવસ બંધ કરો'),
  ] },
  form: { phases: 4, ms: 1500, View: FormView, captions: [
    t('Press the add button', 'ઉમેરવાનું બટન દબાવો'), t('Fill in the details', 'વિગતો ભરો'),
    t('Save it', 'સેવ કરો'), t('It shows in the list', 'તે યાદીમાં દેખાય છે'),
  ] },
  sync: { phases: 4, ms: 1500, View: SyncView, captions: [
    t('Enter it once', 'એક વાર એન્ટ્રી કરો'), t('It is saved on the server', 'તે સર્વર પર સેવ થાય છે'),
    t('Everyone sees it, on every device', 'દરેક ડિવાઇસ પર બધાને દેખાય છે'), t('Everyone sees it, on every device', 'દરેક ડિવાઇસ પર બધાને દેખાય છે'),
  ] },
  help: { phases: 4, ms: 1400, View: HelpView, captions: [
    t('Press “How this works”', '“How this works” દબાવો'), t('The steps open on the side', 'પગલાં બાજુમાં ખુલે છે'),
    t('Follow them one by one', 'એક પછી એક પગલાં અનુસરો'), t('Follow them one by one', 'એક પછી એક પગલાં અનુસરો'),
  ] },
};

/** One looping scene with its caption. The picture is decoration; the caption is read out. */
export const Scene: React.FC<{ id: SceneId; lang: Lang; className?: string }> = ({ id, lang, className }) => {
  const s = SCENES[id];
  const p = usePhase(s.phases, s.ms);
  const caption = s.captions[Math.min(p, s.captions.length - 1)][lang];
  return (
    <div className={cx('scene h-[172px]', className)}>
      <div aria-hidden="true"><s.View p={p} /></div>
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 px-3 pb-2.5">
        <span key={caption} className="fade-in text-center text-[12px] font-semibold text-ink">{caption}</span>
      </div>
      <div className="absolute bottom-[3px] left-1/2 flex -translate-x-1/2 gap-1" aria-hidden="true">
        {Array.from({ length: s.phases }, (_, i) => <i key={i} className={cx('scene-t h-[3px] rounded-full', i === p ? 'w-3 bg-accent' : 'w-[3px] bg-ink-3/35')} />)}
      </div>
    </div>
  );
};

const BY_ROUTE: [string, SceneId][] = [
  ['/hr/kiosk', 'face'], ['/hr/units', 'face'], ['/hr/attendance', 'face'], ['/hr/employees', 'face'], ['/hr/payroll', 'money'], ['/hr', 'form'],
  ['/orders', 'flow'], ['/invoices', 'flow'], ['/export-invoices', 'flow'], ['/crm', 'flow'], ['/packing', 'flow'], ['/client-portal', 'flow'],
  ['/payments', 'money'], ['/cashflow', 'money'], ['/bills', 'money'],
  ['/stock', 'stock'], ['/raw-materials', 'stock'], ['/purchase', 'stock'], ['/rejection', 'stock'], ['/casting', 'stock'], ['/forging', 'stock'], ['/scrap', 'stock'],
  ['/subcontracting', 'jobwork'], ['/subcontractor', 'jobwork'], ['/crome', 'jobwork'], ['/gres', 'jobwork'], ['/in-house-plating', 'jobwork'],
  ['/outside-job-work', 'jobwork'], ['/outside-gres', 'jobwork'],
  ['/dashboard', 'sync'],
];

/** The scene that fits a screen: its own area's picture, or "add, fill, save" for plain registers. */
export const sceneFor = (path: string): SceneId => BY_ROUTE.find(([p]) => path === p || path.startsWith(`${p}/`) || (p === '/hr' && path.startsWith('/hr')))?.[1] ?? 'form';
