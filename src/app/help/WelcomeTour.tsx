import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Boxes, Factory, HelpCircle, MonitorSmartphone, ReceiptText, Users, Wallet, type LucideIcon } from 'lucide-react';
import { ALL_ITEMS } from '../nav';
import { PRODUCT_NAME } from '../settings';
import { Button, Modal, cx } from '../ui';
import { LangToggle } from './HelpDrawer';
import type { L } from './helpContent';
import { useLang } from './lang';
import { Scene, type SceneId } from './scenes';

/**
 * First-login walkthrough of the main areas: a handful of cards, each with a small looping picture
 * of how that area works. Skippable at any point and re-openable from the help drawer
 * ("Take the tour"). The chips on a card open that module.
 */
interface TourCard { icon: LucideIcon; scene: SceneId; kicker: L; title: L; body: L; modules: string[] }

const t = (en: string, gu: string): L => ({ en, gu });

const CARDS: TourCard[] = [
  {
    icon: MonitorSmartphone,
    scene: 'sync',
    kicker: t('Welcome', 'સ્વાગત છે'),
    title: t(`Welcome to ${PRODUCT_NAME}`, `${PRODUCT_NAME} માં તમારું સ્વાગત છે`),
    body: t(
      'This is your own demo workspace. What you and your team enter is saved on the server, so everyone sees the same data on every computer and phone. Here is a two-minute look at the main areas.',
      'આ તમારું પોતાનું ડેમો વર્કસ્પેસ છે. તમે અને તમારી ટીમ જે ભરો છો તે સર્વર પર સેવ થાય છે, તેથી દરેક કમ્પ્યુટર અને ફોન પર બધાને એક જ ડેટા દેખાય છે. ચાલો બે મિનિટમાં મુખ્ય વિભાગો જોઈએ.',
    ),
    modules: ['/dashboard'],
  },
  {
    icon: ReceiptText,
    scene: 'flow',
    kicker: t('Sales', 'વેચાણ'),
    title: t('From enquiry to payment', 'ઇન્ક્વાયરીથી પેમેન્ટ સુધી'),
    body: t(
      'Add your parties, note enquiries in CRM, and take an Order. Dispatch it from Stock, the Invoice is made for you, and Payments shows who owes how much.',
      'પાર્ટી ઉમેરો, CRM માં ઇન્ક્વાયરી નોંધો અને Order લો. Stock માંથી ડિસ્પેચ કરો, Invoice આપોઆપ બનશે, અને Payments માં દેખાશે કે કોની પાસે કેટલા બાકી છે.',
    ),
    modules: ['/parties', '/crm', '/orders', '/invoices', '/payments'],
  },
  {
    icon: Boxes,
    scene: 'stock',
    kicker: t('Inventory', 'ઇન્વેન્ટરી'),
    title: t('Always know what you have', 'તમારી પાસે શું છે તે હંમેશાં ખબર રહે'),
    body: t(
      'A Purchase adds to Stock and a dispatch takes from it, so the count stays right without extra typing. Low stock is flagged before it runs out.',
      'Purchase થી Stock વધે અને ડિસ્પેચથી ઘટે, તેથી વધારાનું લખ્યા વગર ગણતરી સાચી રહે છે. માલ ખૂટે તે પહેલાં ઓછો Stock દેખાઈ આવે છે.',
    ),
    modules: ['/stock', '/raw-materials', '/purchase', '/item-master'],
  },
  {
    icon: Factory,
    scene: 'jobwork',
    kicker: t('Production', 'પ્રોડક્શન'),
    title: t('Material outside is never lost', 'બહાર ગયેલો માલ ક્યારેય ખોવાય નહીં'),
    body: t(
      'Job work records what went to each contractor, what came back, the rejection and the job pay. Crome, Casting, Forging and Scrap each keep their own register.',
      'જોબ વર્કમાં દરેક કોન્ટ્રાક્ટરને શું ગયું, શું પાછું આવ્યું, રિજેક્શન અને મજૂરી — બધું નોંધાય છે. Crome, Casting, Forging અને Scrap નું પોતપોતાનું રજિસ્ટર છે.',
    ),
    modules: ['/subcontracting', '/subcontractor', '/crome', '/casting', '/forging', '/scrap'],
  },
  {
    icon: Users,
    scene: 'face',
    kicker: t('People', 'કર્મચારી'),
    title: t('From a face punch to the salary slip', 'ફેસ પંચથી પગાર સ્લિપ સુધી'),
    body: t(
      'Enrol each employee’s face once. The Face kiosk at the gate then marks attendance, Leave is approved on screen, and Payroll is worked out from the attendance.',
      'દરેક કર્મચારીનો ચહેરો એક વાર નોંધો. પછી ગેટ પરનું Face kiosk હાજરી પૂરે છે, રજા સ્ક્રીન પર મંજૂર થાય છે, અને Payroll હાજરી પરથી ગણાય છે.',
    ),
    modules: ['/hr/employees', '/hr/kiosk', '/hr/attendance', '/hr/leave', '/hr/payroll'],
  },
  {
    icon: Wallet,
    scene: 'money',
    kicker: t('Money and customers', 'પૈસા અને ગ્રાહકો'),
    title: t('The cash book and your clients', 'રોજમેળ અને તમારા ગ્રાહકો'),
    body: t(
      'Cashflow is the daily cash book, closed day by day. Client management holds each client’s prices, and Client portal is where their order requests are approved.',
      'Cashflow એટલે રોજનો રોજમેળ, જે રોજ બંધ થાય છે. Client management માં દરેક ગ્રાહકના ભાવ રહે છે, અને Client portal માં તેમની Order રિક્વેસ્ટ મંજૂર થાય છે.',
    ),
    modules: ['/cashflow', '/client-management', '/client-portal', '/export-invoices'],
  },
  {
    icon: HelpCircle,
    scene: 'help',
    kicker: t('Help', 'મદદ'),
    title: t('Help is always one click away', 'મદદ હંમેશાં એક ક્લિક દૂર'),
    body: t(
      'On any screen, press “How this works” in the top bar for the steps, in English or Gujarati. In Settings you can put your own company name, logo and colour.',
      'કોઈ પણ સ્ક્રીન પર ઉપરની પટ્ટીમાં “How this works” દબાવો — પગલાં English કે ગુજરાતીમાં મળશે. Settings માં તમારી કંપનીનું નામ, લોગો અને રંગ મૂકી શકાય છે.',
    ),
    modules: ['/settings'],
  },
];

const UI = {
  skip: t('Skip', 'છોડો'),
  back: t('Back', 'પાછળ'),
  next: t('Next', 'આગળ'),
  done: t('Start using it', 'શરૂ કરો'),
  open: t('Open', 'ખોલો'),
};

export const WelcomeTour: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const [lang] = useLang();
  const [step, setStep] = useState(0);
  // Every opening starts from the first card.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) { setWasOpen(open); if (open) setStep(0); }

  const card = CARDS[Math.min(step, CARDS.length - 1)];
  const last = step >= CARDS.length - 1;
  const modules = card.modules.map(p => ALL_ITEMS.find(i => i.path === p)).filter(i => i !== undefined);

  return (
    <Modal open={open} onClose={onClose} className="max-w-lg">
      <div lang={lang} className={cx('-m-5 max-h-[calc(100dvh-2rem)] overflow-y-auto p-5', lang === 'gu' && 'gu')} aria-live="polite">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[12px] font-medium tabular-nums text-ink-3">{step + 1} / {CARDS.length}</span>
          <div className="flex items-center gap-2">
            <LangToggle />
            {!last && <button onClick={onClose} className="rounded-md px-2 py-1 text-[13px] text-ink-3 hover:bg-muted hover:text-ink">{UI.skip[lang]}</button>}
          </div>
        </div>

        <div key={step} className="fade-in">
          <Scene id={card.scene} lang={lang} className="mt-4" />

          <div className="mt-4 flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent text-accent-fg"><card.icon size={18} /></span>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-accent">{card.kicker[lang]}</div>
              <h2 className="text-[18px] font-semibold leading-snug">{card.title[lang]}</h2>
            </div>
          </div>

          <p className="mt-3 min-h-[5.5em] leading-relaxed text-ink-2">{card.body[lang]}</p>

          {modules.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="mr-0.5 text-[12px] text-ink-3">{UI.open[lang]}:</span>
              {modules.map(m => (
                <NavLink key={m.path} to={m.path} onClick={onClose}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[12.5px] text-ink-2 transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent">
                  <m.icon size={13} /> {m.label}
                </NavLink>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {CARDS.map((_, i) => (
              <i key={i} className={cx('h-1.5 rounded-full transition-all duration-300', i === step ? 'w-5 bg-accent' : 'w-1.5 bg-line')} />
            ))}
          </div>
          <div className="flex gap-2">
            {step > 0 && <Button variant="outline" size="sm" onClick={() => setStep(s => s - 1)}>{UI.back[lang]}</Button>}
            <Button size="sm" onClick={() => (last ? onClose() : setStep(s => s + 1))}>{last ? UI.done[lang] : UI.next[lang]}</Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
