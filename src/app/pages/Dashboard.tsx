import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, ArrowUpRight, BadgeCheck, Boxes, Factory, Handshake, IndianRupee, Package, PackageCheck, Plus, RefreshCw, ScanFace, ShoppingCart, Store, Truck,
  Users, Wallet,
} from 'lucide-react';
import { Area, Bar, CartesianGrid, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { dashboardApi } from '../../api/dashboard';
import type { DashboardRawData, FullDashboardData } from '../../api/dashboard';
import { partyApi } from '../../api/party';
import { cashflowSummaryApi } from '../../api/cashflow';
import { BrandMark } from '../AppShell';
import { attendance, employees, iso } from '../data/hr';
import { leads, STAGES } from '../data/crm';
import { requests, clients } from '../data/ishita';
import { chitthiNo } from '../pdf/chitthi';
import { contractorName, jobCalc, jobs as jobStore } from '../data/production';
import { CountUp, Donut, FunnelBar, LiveDot, Meter, Ring, Rise, Spark, Spotlight, Tank } from '../motion';
import { useSettings } from '../settings';
import { Badge, Card, ErrorNote, Tabs, cx, fmtDate, inr, num, useAsync } from '../ui';
import { normalizeDates } from './sales/shared';

const PALETTE = ['var(--accent)', '#10b981', '#f59e0b', '#ef4444', '#0ea5e9', '#8b5cf6', '#ec4899', '#64748b'];
const short = (n: number) => (Math.abs(n) >= 1e7 ? `₹${(n / 1e7).toFixed(1)}Cr` : Math.abs(n) >= 1e5 ? `₹${(n / 1e5).toFixed(1)}L` : Math.abs(n) >= 1e3 ? `₹${(n / 1e3).toFixed(0)}k` : `₹${Math.round(n)}`);
const count = (n: number) => num(Math.round(n));
const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const initials = (name: string) => name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();

/* --------------------------------- pieces --------------------------------- */

const Kpi: React.FC<{
  label: string; value: number; format: (n: number) => string; hint?: React.ReactNode; icon: React.ReactNode; spark?: number[]; color?: string; to?: string; delay: number;
}> = ({ label, value, format, hint, icon, spark, color = 'var(--accent)', to, delay }) => {
  const body = (
    <Spotlight color={color} className="group lift h-full overflow-hidden rounded-xl border border-line bg-surface p-4">
      <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-10 transition-transform duration-500 group-hover:scale-150" style={{ background: color }} />
      <div className="flex items-start justify-between">
        <span className="text-[12.5px] font-medium text-ink-2">{label}</span>
        <span className="grid h-8 w-8 place-items-center rounded-lg transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110" style={{ background: `color-mix(in srgb, ${color} 14%, transparent)`, color }}>{icon}</span>
      </div>
      <div className="mt-1 text-[24px] font-semibold tracking-tight tabular-nums"><CountUp value={value} format={format} /></div>
      {hint && <div className="text-[12px] text-ink-3">{hint}</div>}
      {spark && spark.length > 1 && <div className="-mx-1 mt-1"><Spark data={spark} color={color} id={label.replace(/\W/g, '')} /></div>}
      {to && <ArrowUpRight size={14} className="absolute bottom-3 right-3 text-ink-3 opacity-0 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100" />}
    </Spotlight>
  );
  return <Rise delay={delay} className="h-full">{to ? <Link to={to} className="block h-full">{body}</Link> : body}</Rise>;
};

const Panel: React.FC<{ title: React.ReactNode; to?: string; delay: number; className?: string; action?: React.ReactNode; children: React.ReactNode }> = ({
  title, to, delay, className, action, children,
}) => (
  <Rise delay={delay} className={className}>
    <Card className="h-full" title={title}
      action={action ?? (to && <Link to={to} className="flex items-center gap-1 text-[13px] text-accent hover:underline">Open <ArrowUpRight size={14} /></Link>)}>
      {children}
    </Card>
  </Rise>
);

const Skeleton: React.FC = () => (
  <div className="space-y-4">
    <div className="skeleton h-36 rounded-2xl" />
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-24 rounded-xl" />)}</div>
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-6">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-32 rounded-xl" />)}</div>
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-3"><div className="skeleton h-80 rounded-xl xl:col-span-2" /><div className="skeleton h-80 rounded-xl" /></div>
  </div>
);

const Clock: React.FC = () => {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  return <span className="tabular-nums">{now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>;
};

/** "2 min ago", kept up to date on its own. */
const Ago: React.FC<{ at: number }> = ({ at }) => {
  const [now, setNow] = useState(at);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  const mins = Math.max(0, Math.floor((now - at) / 60_000));
  return <>{mins < 1 ? 'just now' : mins < 60 ? `${mins} min ago` : `${Math.floor(mins / 60)} h ago`}</>;
};

interface Stage { label: string; value: number; format: (n: number) => string; hint: string; to: string; icon: React.ReactNode; color: string; alert?: boolean }

/** The factory's enquiry-to-payment journey, with parcels travelling between the stages. */
const FlowStrip: React.FC<{ stages: Stage[] }> = ({ stages }) => {
  const [hot, setHot] = useState<number | null>(null);
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:flex xl:items-stretch xl:gap-0" onMouseLeave={() => setHot(null)}>
      {stages.map((s, i) => (
        <React.Fragment key={s.label}>
          <Link to={s.to} onMouseEnter={() => setHot(i)} onFocus={() => setHot(i)} onBlur={() => setHot(null)}
            className={cx('flow-stage group relative min-w-0 flex-1 rounded-xl border border-line bg-surface p-3 transition-[opacity,transform,box-shadow,border-color] duration-200',
              hot === i && '-translate-y-0.5 shadow-[0_10px_30px_-14px_rgb(0_0_0/.25)]', hot !== null && hot !== i && 'opacity-55')}
            style={hot === i ? { borderColor: s.color } : undefined}>
            <div className="flex items-center gap-2">
              <span className="flow-icon grid h-8 w-8 shrink-0 place-items-center rounded-lg" style={{ background: `color-mix(in srgb, ${s.color} 14%, transparent)`, color: s.color }}>{s.icon}</span>
              <span className="truncate text-[12px] font-medium text-ink-2">{s.label}</span>
              {s.alert && <span className="ml-auto"><LiveDot color="#ef4444" /></span>}
            </div>
            <div className="mt-2 text-[20px] font-semibold leading-none tracking-tight tabular-nums"><CountUp value={s.value} format={s.format} /></div>
            <div className="mt-1 truncate text-[11.5px] text-ink-3">{s.hint}</div>
            <span className="absolute inset-x-3 bottom-0 h-[2px] origin-left scale-x-0 rounded-full transition-transform duration-300 group-hover:scale-x-100" style={{ background: s.color }} />
          </Link>
          {i < stages.length - 1 && (
            <span className="relative hidden h-[2px] w-7 shrink-0 self-center bg-line xl:block" aria-hidden="true">
              <i className="flow-dot" style={{ animationDelay: `${i * 0.35}s`, background: s.color }} />
              <i className="flow-dot" style={{ animationDelay: `${i * 0.35 + 1.2}s`, background: s.color }} />
            </span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

type ChartRow = { label: string; sales: number; orders: number };
type TipProps = { active?: boolean; payload?: readonly { payload?: ChartRow }[] };
const SalesTip: React.FC<TipProps> = ({ active, payload }) => {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2 text-[12px] shadow-[0_12px_30px_-12px_rgb(0_0_0/.3)]">
      <div className="mb-1 font-semibold">{row.label}</div>
      <div className="flex items-center justify-between gap-6"><span className="flex items-center gap-1.5 text-ink-2"><i className="h-2 w-2 rounded-full bg-accent" />Sales</span><b className="tabular-nums">{inr(row.sales)}</b></div>
      <div className="flex items-center justify-between gap-6"><span className="flex items-center gap-1.5 text-ink-2"><i className="h-2 w-2 rounded-full bg-sky-500" />Orders</span><b className="tabular-nums">{num(row.orders)}</b></div>
      {row.orders > 0 && <div className="mt-1 border-t border-line pt-1 text-ink-3">Avg order {inr(row.sales / row.orders)}</div>}
    </div>
  );
};

/** Legend chip that shows or hides a chart series. */
const SeriesChip: React.FC<{ on: boolean; color: string; onClick: () => void; children: React.ReactNode }> = ({ on, color, onClick, children }) => (
  <button onClick={onClick} aria-pressed={on}
    className={cx('flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium transition-all duration-200 active:scale-95',
      on ? 'border-line bg-surface text-ink' : 'border-transparent bg-muted text-ink-3 line-through')}>
    <i className="h-2 w-2 rounded-full transition-opacity" style={{ background: color, opacity: on ? 1 : 0.35 }} />{children}
  </button>
);

type FeedKind = 'sales' | 'money' | 'people' | 'production';
const FEED_TABS = [
  { id: 'all', label: 'All' }, { id: 'sales', label: 'Sales' }, { id: 'money', label: 'Money' }, { id: 'people', label: 'People' }, { id: 'production', label: 'Jobs' },
];

const QUICK = [
  { label: 'New order', to: '/orders?new=1', icon: ShoppingCart },
  { label: 'New purchase', to: '/purchase?new=1', icon: Truck },
  { label: 'Send to job work', to: '/subcontracting?new=1', icon: Factory },
  { label: 'Receive payment', to: '/payments', icon: IndianRupee },
  { label: 'Mark attendance', to: '/hr/kiosk', icon: ScanFace },
];

/* ---------------------------------- page ---------------------------------- */

// The last dashboard loaded in this tab: shown at once on the next visit while fresh data loads.
type DashboardData = { raw: DashboardRawData; full: FullDashboardData; cash: Awaited<ReturnType<typeof cashflowSummaryApi.get>> | null; at: number };
let lastDashboard: { key: string; data: DashboardData } | null = null;
const sessionKey = () => localStorage.getItem('accessToken') || '';

const Dashboard: React.FC = () => {
  const { settings } = useSettings();
  const q = useAsync(async () => {
    // fetchAllData swallows per-endpoint errors, so one endpoint is probed alongside it
    // to surface an expired session instead of a dashboard full of zeros.
    const [, raw, cash] = await Promise.all([partyApi.getAllParties(), dashboardApi.fetchAllData(), cashflowSummaryApi.get().catch(() => null)]);
    const full = await dashboardApi.getFullDashboard(raw);
    const data = { raw: normalizeDates(raw), full: normalizeDates(full), cash, at: Date.now() };
    lastDashboard = { key: sessionKey(), data };
    return data;
  }, [], lastDashboard?.key === sessionKey() ? lastDashboard.data : undefined);
  const [range, setRange] = useState('12m');
  const [show, setShow] = useState({ sales: true, orders: true });
  const [dueOn, setDueOn] = useState<number | null>(null);
  const [catOn, setCatOn] = useState<number | null>(null);
  const [deptOn, setDeptOn] = useState<string | null>(null);
  const [feedTab, setFeedTab] = useState('all');

  // Sample modules
  const emps = employees.use();
  const att = attendance.use();
  const crm = leads.use();
  const reqs = requests.use();
  const cl = clients.use();
  const jw = jobStore.use();

  const today = iso(new Date());

  const live = useMemo(() => {
    if (!q.data) return null;
    const orders = q.data.raw.allOrders;
    const byDay = new Map<string, { sales: number; orders: number }>();
    const byMonth = new Map<string, { sales: number; orders: number }>();
    for (const o of orders) {
      const d = String(o.orderDate).slice(0, 10);
      const m = d.slice(0, 7);
      const a = byDay.get(d) || { sales: 0, orders: 0 }; a.sales += o.grandTotal || 0; a.orders += 1; byDay.set(d, a);
      const b = byMonth.get(m) || { sales: 0, orders: 0 }; b.sales += o.grandTotal || 0; b.orders += 1; byMonth.set(m, b);
    }
    const days = Array.from({ length: 30 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 29 + i); const k = iso(d); return { key: k, label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), ...(byDay.get(k) || { sales: 0, orders: 0 }) }; });
    const months = Array.from({ length: 12 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 11 + i); const k = iso(d).slice(0, 7); return { key: k, label: d.toLocaleDateString('en-IN', { month: 'short' }), ...(byMonth.get(k) || { sales: 0, orders: 0 }) }; });
    const thisMonth = months[11].sales;
    const lastMonth = months[10].sales;
    const received = q.data.raw.allPayments.reduce((s, p) => s + (p.receivedAmount || 0), 0);
    const dispatched = orders.filter(o => o.orderStatus === 'DISPATCHED').length;
    return { days, months, thisMonth, lastMonth, received, dispatched };
  }, [q.data]);

  const people = useMemo(() => {
    const active = emps.filter(e => e.active);
    const latest = att.reduce((m, a) => (a.date > m ? a.date : m), '');
    const day = att.filter(a => a.date === latest);
    const present = day.filter(a => a.inTime).length;
    const late = day.filter(a => a.status === 'LATE').length;
    const depts = [...new Set(active.map(e => e.department))].map(d => {
      const ids = new Set(active.filter(e => e.department === d).map(e => e.id));
      const inn = day.filter(a => ids.has(a.employeeId) && a.inTime).length;
      return { d, total: ids.size, in: inn };
    }).sort((a, b) => b.total - a.total);
    const week = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 14 + i); const k = iso(d); return att.filter(a => a.date === k && a.inTime).length; });
    // Who is in, for the row of faces.
    const faces = day.filter(a => a.inTime).flatMap(a => {
      const e = active.find(x => x.id === a.employeeId);
      return e ? [{ id: e.id, name: e.name, department: e.department, late: a.status === 'LATE', inTime: a.inTime }] : [];
    });
    return { active: active.length, present, late, latest, isToday: latest === today, depts, week, faces, payroll: active.reduce((s, e) => s + e.monthlySalary, 0) };
  }, [emps, att, today]);

  const pipeline = useMemo(() => {
    const open = crm.filter(l => l.stage !== 'Won' && l.stage !== 'Lost');
    const stages = STAGES.filter(s => s !== 'Lost').map(s => ({ s, n: crm.filter(l => l.stage === s).length, v: crm.filter(l => l.stage === s).reduce((t, l) => t + l.value, 0) }));
    return { open: open.reduce((s, l) => s + l.value, 0), count: open.length, stages, due: open.filter(l => l.nextFollowUp && l.nextFollowUp <= today).length };
  }, [crm, today]);

  // Subcontracting (job work) still out with each job worker.
  const jobwork = useMemo(() => {
    const open = jw.filter(j => j.status === 'IN_PROCESS');
    const byWorker = new Map<string, number>();
    open.forEach(j => { const name = contractorName(j.contractorId); byWorker.set(name, (byWorker.get(name) || 0) + jobCalc(j).pending); });
    const vendors = [...byWorker.entries()].map(([name, kg]) => ({ name, kg })).sort((a, b) => b.kg - a.kg).slice(0, 5);
    const countOf = (s: string) => jw.filter(j => j.status === s).length;
    return { out: vendors.reduce((s, v) => s + v.kg, 0), vendors, inProcess: open.length, completed: countOf('COMPLETED'), rejected: countOf('REJECTED') };
  }, [jw]);

  const feed = useMemo(() => {
    type F = { at: string; icon: React.ReactNode; text: React.ReactNode; tone: string; kind: FeedKind };
    const items: F[] = [];
    if (q.data) {
      q.data.full.recentOrders.forEach(o => items.push({ kind: 'sales', at: String(o.orderDate).slice(0, 10), icon: <ShoppingCart size={14} />, tone: 'var(--accent)', text: <>New order from <b>{o.party?.name || o.customerName || 'customer'}</b> · {inr(o.grandTotal)}</> }));
      q.data.raw.allPayments.filter(p => p.lastReceivedDate).forEach(p => items.push({ kind: 'money', at: String(p.lastReceivedDate).slice(0, 10), icon: <IndianRupee size={14} />, tone: '#10b981', text: <>Payment received · {inr(p.receivedAmount)}</> }));
    }
    att.filter(a => a.date === today && a.inTime).forEach(a => items.push({ kind: 'people', at: today, icon: <ScanFace size={14} />, tone: '#0ea5e9', text: <><b>{emps.find(e => e.id === a.employeeId)?.name}</b> punched in at {a.inTime}</> }));
    reqs.forEach(r => items.push({ kind: 'sales', at: r.date, icon: <Store size={14} />, tone: '#f59e0b', text: <><b>{cl.find(c => c.id === r.clientId)?.company}</b> sent an order request</> }));
    crm.filter(l => l.stage === 'Won').forEach(l => items.push({ kind: 'sales', at: l.lastContact, icon: <BadgeCheck size={14} />, tone: '#10b981', text: <>Deal won · <b>{l.company}</b> {inr(l.value)}</> }));
    jw.forEach(j => j.sends.forEach(s => items.push({ kind: 'production', at: s.date, icon: <Factory size={14} />, tone: '#8b5cf6', text: <>Chitthi {chitthiNo(j.id)} sent to <b>{contractorName(j.contractorId)}</b></> })));
    return items.sort((a, b) => b.at.localeCompare(a.at));
  }, [q.data, att, emps, reqs, cl, crm, jw, today]);

  if (q.loading && !q.data) return <Skeleton />;
  if (q.error || !q.data || !live) return <ErrorNote error={q.error} onRetry={q.reload} />;
  const d = q.data.full;
  const k = d.keyMetrics;
  const series = range === '12m' ? live.months : live.days;
  const growth = live.lastMonth ? ((live.thisMonth - live.lastMonth) / live.lastMonth) * 100 : null;
  const dueTotal = d.paymentStatusBreakdown.reduce((s, p) => s + p.amount, 0);
  const dueSlices = d.paymentStatusBreakdown.filter(p => p.amount > 0).map(p => ({ label: p.status, value: p.amount, color: p.color, count: p.count }));
  const cats = d.categoryDistribution.slice(0, 6).map((c, i) => ({ label: c.name, value: c.value, color: PALETTE[i % PALETTE.length] }));
  const catTotal = cats.reduce((s, c) => s + c.value, 0);
  const sub = jobwork;
  const subTotal = sub.inProcess + sub.completed + sub.rejected;
  const waiting = reqs.filter(r => r.status === 'PENDING_APPROVAL');
  const lowStock = [...d.lowStockItems.map(i => ({ name: i.product?.productName, qty: i.quantityInKg, alert: i.lowStockAlert })),
    ...d.lowStockRawItems.map(i => ({ name: i.product?.productName, qty: i.quantityInKg, alert: i.lowStockAlert }))]
    .sort((a, b) => (a.alert ? a.qty / a.alert : 0) - (b.alert ? b.qty / b.alert : 0));
  const maxProduct = Math.max(1, ...d.topProducts.map(p => p.revenue));
  const maxCustomer = Math.max(1, ...d.topCustomers.map(c => c.totalAmount));
  const shownFeed = feed.filter(f => feedTab === 'all' || f.kind === feedTab).slice(0, 18);
  const toggle = (key: 'sales' | 'orders') => setShow(s => (s[key] && !s[key === 'sales' ? 'orders' : 'sales'] ? s : { ...s, [key]: !s[key] }));

  const stages: Stage[] = [
    { label: 'Enquiries', value: pipeline.count, format: count, hint: `${short(pipeline.open)} in the pipeline`, to: '/crm', icon: <Handshake size={16} />, color: '#8b5cf6', alert: pipeline.due > 0 },
    { label: 'Orders in hand', value: k.pendingOrders, format: count, hint: 'waiting to be made', to: '/orders', icon: <ShoppingCart size={16} />, color: 'var(--accent)' },
    { label: 'At job workers', value: sub.inProcess, format: count, hint: `${num(sub.out, 0)} kg out`, to: '/subcontracting', icon: <Factory size={16} />, color: '#f59e0b' },
    { label: 'Ready to ship', value: k.completedOrders, format: count, hint: 'packed and waiting', to: '/orders', icon: <PackageCheck size={16} />, color: '#0ea5e9' },
    { label: 'Dispatched', value: live.dispatched, format: count, hint: 'on the way or delivered', to: '/orders', icon: <Truck size={16} className="truck" />, color: '#10b981' },
    { label: 'Payment due', value: k.totalOutstanding, format: short, hint: `${k.overduePayments} overdue`, to: '/payments', icon: <IndianRupee size={16} />, color: '#ef4444', alert: k.overduePayments > 0 },
  ];

  return (
    <div className="space-y-4">
      {/* Hero */}
      <Rise>
        <div className="relative overflow-hidden rounded-2xl bg-accent p-6 text-accent-fg">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/10" />
          <BrandMark className="bars-live pointer-events-none absolute -bottom-10 right-8 h-52 w-auto text-white opacity-[.09]" />
          <div className="relative flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[13px] opacity-80"><LiveDot color="#a7f3d0" /> Live · <Clock /> · {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
              <h1 className="mt-1 text-[26px] font-semibold tracking-tight">{greet()}, here's {settings.companyName} today</h1>
              <p className="mt-1 opacity-80">
                {live.thisMonth > 0 ? <>This month's sales are <b>{inr(live.thisMonth)}</b>{growth !== null && <> — {growth >= 0 ? 'up' : 'down'} {Math.abs(growth).toFixed(0)}% on last month</>}.</> : 'No sales booked yet this month.'}
                {' '}{waiting.length > 0 && <>{waiting.length} client request{waiting.length > 1 ? 's' : ''} waiting.</>}
              </p>
            </div>
            <div className="flex gap-6">
              {[['Orders', k.totalOrders, count], ['Outstanding', k.totalOutstanding, short], ['Collected', live.received, short]].map(([l, v, f], i) => (
                <div key={i}>
                  <div className="text-[12px] opacity-75">{l as string}</div>
                  <div className="text-[22px] font-semibold tabular-nums"><CountUp value={v as number} format={f as (n: number) => string} /></div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative mt-5 flex flex-wrap items-center gap-2">
            {QUICK.map((a, i) => (
              <Link key={a.label} to={a.to} style={{ animationDelay: `${250 + i * 60}ms` }}
                className="rise group flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[12.5px] font-medium backdrop-blur transition-[background-color,transform] duration-200 hover:-translate-y-0.5 hover:bg-white/25 active:scale-95">
                {a.to.includes('new=1') ? <Plus size={13} className="transition-transform duration-300 group-hover:rotate-90" /> : <a.icon size={13} />}{a.label}
              </Link>
            ))}
            <button onClick={q.reload} disabled={q.loading} title="Refresh the dashboard"
              className="ml-auto flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[12px] opacity-80 transition-[opacity,background-color] hover:bg-white/15 hover:opacity-100 disabled:cursor-wait">
              <RefreshCw size={13} className={cx(q.loading && 'spin')} />{q.loading ? 'Refreshing…' : <>Updated <Ago key={q.data.at} at={q.data.at} /></>}
            </button>
          </div>
        </div>
      </Rise>

      {/* Enquiry to payment */}
      <Rise delay={60}>
        <div className="mb-2 flex items-center gap-2 px-1 text-[12px] font-semibold uppercase tracking-wider text-ink-3">From enquiry to payment <LiveDot /></div>
        <FlowStrip stages={stages} />
      </Rise>

      {/* KPI row */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Kpi delay={0} label="Total sales" value={k.totalSales} format={short} hint={`${num(k.totalOrders)} orders`} icon={<IndianRupee size={16} />} spark={live.days.map(x => x.sales)} to="/orders" />
        <Kpi delay={60} label="Outstanding" value={k.totalOutstanding} format={short} hint={`${k.overduePayments} overdue`} icon={<AlertTriangle size={16} />} color="#ef4444" to="/payments" />
        <Kpi delay={120} label="Stock value" value={k.totalInventoryValue} format={short} hint={`${k.lowStockCount} items low`} icon={<Boxes size={16} />} color="#0ea5e9" to="/stock" />
        <Kpi delay={180} label="Pending orders" value={k.pendingOrders} format={count} hint={`${k.completedOrders} ready`} icon={<Truck size={16} />} color="#f59e0b" spark={live.days.map(x => x.orders)} to="/orders" />
        <Kpi delay={240} label={people.isToday ? 'Present today' : 'Present'} value={people.present} format={n => `${Math.round(n)}/${people.active}`} hint={`${people.late} late`} icon={<Users size={16} />} color="#10b981" spark={people.week} to="/hr/attendance" />
        <Kpi delay={300} label="Open pipeline" value={pipeline.open} format={short} hint={`${pipeline.count} leads · ${pipeline.due} follow-ups`} icon={<Handshake size={16} />} color="#8b5cf6" to="/crm" />
      </div>

      {/* Sales + payments */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel delay={0} className="xl:col-span-2" title={<span className="flex items-center gap-2">Sales & orders {growth !== null && <Badge tone={growth >= 0 ? 'green' : 'red'}>{growth >= 0 ? '▲' : '▼'} {Math.abs(growth).toFixed(0)}% MoM</Badge>}</span>}
          action={
            <div className="flex flex-wrap items-center justify-end gap-2">
              <SeriesChip on={show.sales} color="var(--accent)" onClick={() => toggle('sales')}>Sales</SeriesChip>
              <SeriesChip on={show.orders} color="#0ea5e9" onClick={() => toggle('orders')}>Orders</SeriesChip>
              <Tabs value={range} onChange={setRange} tabs={[{ id: '30d', label: '30 days' }, { id: '12m', label: '12 months' }]} />
            </div>
          }>
          <div className="h-[300px] px-2 pb-4">
            <ResponsiveContainer>
              <ComposedChart data={series} margin={{ left: 4, right: 12, top: 8 }}>
                <defs>
                  <linearGradient id="dashSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="label" stroke="var(--ink-3)" fontSize={12} tickLine={false} axisLine={false} interval={range === '30d' ? 3 : 0} />
                <YAxis yAxisId="s" hide={!show.sales} tickFormatter={short} stroke="var(--ink-3)" fontSize={12} tickLine={false} axisLine={false} width={60} />
                <YAxis yAxisId="o" hide={!show.orders} orientation="right" stroke="var(--ink-3)" fontSize={12} tickLine={false} axisLine={false} width={30} allowDecimals={false} />
                <Tooltip cursor={{ fill: 'var(--muted)', opacity: 0.6 }} content={(p: unknown) => <SalesTip {...(p as TipProps)} />} />
                {show.orders && <Bar yAxisId="o" dataKey="orders" name="Orders" fill="#0ea5e9" opacity={0.35} radius={[4, 4, 0, 0]} animationDuration={900} activeBar={{ opacity: 0.8 }} />}
                {show.sales && <Area yAxisId="s" type="monotone" dataKey="sales" name="Sales" stroke="var(--accent)" strokeWidth={2.5} fill="url(#dashSales)" animationDuration={1200}
                  activeDot={{ r: 6, strokeWidth: 3, stroke: 'var(--surface)' }} />}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel delay={80} title="Money owed to you" to="/payments">
          <div className="flex flex-col items-center px-5 pb-5">
            <Donut slices={dueSlices} active={dueOn} onActive={setDueOn}>
              <div>
                <div className="text-[11px] text-ink-3">{dueOn !== null ? dueSlices[dueOn]?.label : 'Total due'}</div>
                <div className="text-[18px] font-semibold tabular-nums">
                  {dueOn !== null && dueSlices[dueOn] ? short(dueSlices[dueOn].value) : <CountUp value={dueTotal} format={short} />}
                </div>
                {dueOn !== null && dueSlices[dueOn] && <div className="text-[11px] text-ink-3">{Math.round((dueSlices[dueOn].value / (dueTotal || 1)) * 100)}% of dues</div>}
              </div>
            </Donut>
            <div className="mt-3 w-full space-y-1" onMouseLeave={() => setDueOn(null)}>
              {dueSlices.map((p, i) => (
                <Link key={p.label} to="/payments" onMouseEnter={() => setDueOn(i)} onFocus={() => setDueOn(i)}
                  className={cx('block rounded-lg px-2 py-1.5 transition-[background-color,opacity] duration-150', dueOn === i ? 'bg-muted' : dueOn !== null && 'opacity-50')}>
                  <div className="mb-1 flex justify-between text-[13px]"><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />{p.label} <span className="text-ink-3">· {p.count}</span></span><b className="tabular-nums">{inr(p.value)}</b></div>
                  <Meter pct={dueTotal ? (p.value / dueTotal) * 100 : 0} color={p.color} delay={300 + i * 120} />
                </Link>
              ))}
              {!dueSlices.length && <div className="py-6 text-center text-ink-3">Nothing is due. All payments are collected.</div>}
            </div>
          </div>
        </Panel>
      </div>

      {/* Breakdown row */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Panel delay={0} title="Unit comparison">
          <div className="space-y-4 px-5 pb-5">
            {d.floorComparison.map((f, i) => {
              const max = Math.max(1, ...d.floorComparison.map(x => x.sales));
              return (
                <div key={f.floor}>
                  <div className="mb-1 flex justify-between text-[13px]"><span className="font-medium">{i === 0 ? 'Unit 1' : 'Unit 2'}</span><b className="tabular-nums">{inr(f.sales)}</b></div>
                  <Meter pct={(f.sales / max) * 100} color={PALETTE[i]} delay={150 + i * 150} />
                  <div className="mt-1 flex gap-3 text-[12px] text-ink-3"><span>{f.orders} orders</span><span>{f.invoices} invoices</span><span>{f.payments} payments</span></div>
                </div>
              );
            })}
            <div className="grid grid-cols-2 gap-2 border-t border-line pt-3 text-center">
              {d.invoiceStatusBreakdown.map(s => (
                <Link key={s.status} to="/invoices" className="rounded-lg bg-muted p-2 transition-colors hover:bg-accent-soft"><div className="text-[11px] text-ink-3">{s.status} invoices</div><div className="text-[18px] font-semibold"><CountUp value={s.count} format={count} /></div></Link>
              ))}
            </div>
          </div>
        </Panel>

        <Panel delay={70} title="Stock by category" to="/stock">
          <div className="flex flex-col items-center px-4 pb-4">
            {cats.length ? (
              <>
                <Donut slices={cats} size={150} stroke={20} active={catOn} onActive={setCatOn}>
                  <div>
                    <div className="max-w-[84px] truncate text-[11px] text-ink-3">{catOn !== null ? cats[catOn]?.label : 'Stock value'}</div>
                    <div className="text-[16px] font-semibold tabular-nums">{short(catOn !== null && cats[catOn] ? cats[catOn].value : catTotal)}</div>
                  </div>
                </Donut>
                <div className="mt-3 w-full space-y-0.5" onMouseLeave={() => setCatOn(null)}>
                  {cats.map((c, i) => (
                    <div key={c.label} onMouseEnter={() => setCatOn(i)}
                      className={cx('flex justify-between rounded-md px-2 py-1 text-[12.5px] transition-[background-color,opacity] duration-150', catOn === i ? 'bg-muted' : catOn !== null && 'opacity-50')}>
                      <span className="flex items-center gap-2 truncate"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: c.color }} />{c.label}</span>
                      <span className="tabular-nums text-ink-2">{short(c.value)} · {Math.round((c.value / (catTotal || 1)) * 100)}%</span>
                    </div>
                  ))}
                </div>
              </>
            ) : <div className="py-16 text-center text-ink-3">No stock yet</div>}
          </div>
        </Panel>

        <Panel delay={140} title="Top products">
          <div className="space-y-3 px-5 pb-5">
            {d.topProducts.map((p, i) => (
              <div key={p.name}>
                <div className="mb-1 flex justify-between text-[13px]"><span className="truncate pr-2 font-medium">{p.name}</span><span className="tabular-nums">{short(p.revenue)}</span></div>
                <Meter pct={(p.revenue / maxProduct) * 100} color={PALETTE[i % PALETTE.length]} delay={200 + i * 90} />
              </div>
            ))}
            {!d.topProducts.length && <div className="py-12 text-center text-ink-3">No orders yet</div>}
          </div>
        </Panel>

        <Panel delay={210} title="Top customers" to="/parties">
          <div className="space-y-3 px-5 pb-5">
            {d.topCustomers.map((c, i) => (
              <div key={c.name} className="flex items-center gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[12px] font-semibold text-white" style={{ background: PALETTE[i % PALETTE.length] }}>{c.name.slice(0, 2).toUpperCase()}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between text-[13px]"><span className="truncate font-medium">{c.name}</span><span className="tabular-nums">{short(c.totalAmount)}</span></div>
                  <Meter pct={(c.totalAmount / maxCustomer) * 100} color={PALETTE[i % PALETTE.length]} delay={260 + i * 90} className="mt-1" />
                  <div className="mt-0.5 text-[11px] text-ink-3">{c.orders} orders</div>
                </div>
              </div>
            ))}
            {!d.topCustomers.length && <div className="py-12 text-center text-ink-3">No orders yet</div>}
          </div>
        </Panel>
      </div>

      {/* Operations row */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Panel delay={0} title={<span className="flex items-center gap-2">Attendance
          <Link to="/hr/kiosk" title="Open the face kiosk" className="relative grid h-6 w-6 place-items-center rounded-md bg-emerald-500/12 text-emerald-600"><ScanFace size={14} /><i className="scan-line" /></Link></span>} to="/hr/attendance">
          <div className="flex flex-col items-center px-5 pb-5">
            <Ring pct={people.active ? (people.present / people.active) * 100 : 0} size={116} stroke={11} color="#10b981">
              <div><div className="text-[22px] font-semibold"><CountUp value={people.present} format={count} /></div><div className="text-[11px] text-ink-3">of {people.active} in</div></div>
            </Ring>
            <div className="mt-3 flex flex-wrap justify-center gap-1">
              {people.faces.slice(0, 14).map((f, i) => (
                <span key={f.id} title={`${f.name} · ${f.department} · in at ${f.inTime}${f.late ? ' (late)' : ''}`} style={{ animationDelay: `${400 + i * 45}ms` }}
                  className={cx('avatar-pop grid h-7 w-7 cursor-default place-items-center rounded-full text-[10px] font-semibold ring-2 ring-surface transition-[opacity,transform] duration-200 hover:scale-125',
                    f.late ? 'bg-amber-500/20 text-amber-700 dark:text-amber-400' : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
                    deptOn && deptOn !== f.department && 'opacity-20', deptOn === f.department && 'scale-110')}>{initials(f.name)}</span>
              ))}
              {people.faces.length > 14 && <span className="grid h-7 place-items-center rounded-full bg-muted px-2 text-[10px] font-semibold text-ink-2">+{people.faces.length - 14}</span>}
            </div>
            <div className="mt-3 w-full" onMouseLeave={() => setDeptOn(null)}>
              {people.depts.slice(0, 4).map((x, i) => (
                <div key={x.d} onMouseEnter={() => setDeptOn(x.d)} className={cx('cursor-default rounded-md px-1.5 py-1 transition-colors', deptOn === x.d && 'bg-muted')}>
                  <div className="flex justify-between text-[12px]"><span>{x.d}</span><span className="text-ink-3">{x.in}/{x.total}</span></div>
                  <Meter pct={x.total ? (x.in / x.total) * 100 : 0} color="#10b981" delay={300 + i * 80} />
                </div>
              ))}
            </div>
            <div className="mt-2 text-[12px] text-ink-3">Monthly payroll {inr(people.payroll)}</div>
          </div>
        </Panel>

        <Panel delay={70} title="Production" to="/subcontracting">
          <div className="px-5 pb-5">
            <div className="flex items-center justify-around">
              {[['In process', sub.inProcess, '#f59e0b'], ['Done', sub.completed, '#10b981'], ['Rejected', sub.rejected, '#ef4444']].map(([l, v, c]) => (
                <div key={l as string} className="flex flex-col items-center">
                  <Ring pct={subTotal ? ((v as number) / subTotal) * 100 : 0} size={72} stroke={8} color={c as string}>
                    <span className="text-[16px] font-semibold"><CountUp value={v as number} format={count} /></span>
                  </Ring>
                  <span className="mt-1 text-[12px] text-ink-3">{l as string}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-lg bg-muted p-3">
              <div className="flex justify-between text-[13px]"><span className="flex items-center gap-1.5 text-ink-2"><Truck size={14} className="truck" /> Out with job workers</span><b><CountUp value={jobwork.out} format={n => `${num(n, 0)} kg`} /></b></div>
              <div className="mt-2 space-y-2">
                {jobwork.vendors.map((v, i) => (
                  <div key={v.name}>
                    <div className="flex justify-between text-[12px]"><span className="truncate">{v.name}</span><span className="text-ink-3">{num(v.kg, 0)} kg</span></div>
                    <Meter moving pct={jobwork.vendors[0].kg ? (v.kg / jobwork.vendors[0].kg) * 100 : 0} color="#8b5cf6" delay={300 + i * 80} className="bg-surface" />
                  </div>
                ))}
                {!jobwork.vendors.length && <div className="py-3 text-center text-[12px] text-ink-3">Nothing is out for job work.</div>}
              </div>
            </div>
          </div>
        </Panel>

        <Panel delay={140} title="Sales pipeline" to="/crm">
          <div className="space-y-1.5 px-5 pb-5">
            {pipeline.stages.map((s, i) => {
              const max = Math.max(1, ...pipeline.stages.map(x => x.v));
              return (
                <Link key={s.s} to="/crm" className="group flex items-center gap-2 rounded-md py-0.5">
                  <div className="w-[88px] shrink-0 truncate text-[12px] text-ink-2 group-hover:text-ink">{s.s}</div>
                  <div className="flex-1"><FunnelBar pct={(s.v / max) * 100} color={PALETTE[i % PALETTE.length]} delay={250 + i * 100}>{s.n}</FunnelBar></div>
                  <div className="w-[52px] text-right text-[12px] tabular-nums">{short(s.v)}</div>
                </Link>
              );
            })}
            <div className="flex justify-between border-t border-line pt-3 text-[13px]"><span className="text-ink-2">Follow-ups due</span><Badge tone={pipeline.due ? 'red' : 'green'}>{pipeline.due}</Badge></div>
          </div>
        </Panel>

        <Panel delay={210} title={<span className="flex items-center gap-2">Activity <LiveDot /></span>} action={<span className="text-[12px] text-ink-3">{shownFeed.length} recent</span>}>
          <div className="grid grid-cols-5 gap-1 px-5 pb-2">
            {FEED_TABS.map(t => (
              <button key={t.id} onClick={() => setFeedTab(t.id)} aria-pressed={feedTab === t.id}
                className={cx('truncate rounded-full px-1 py-1 text-center text-[11.5px] font-medium transition-colors duration-150', feedTab === t.id ? 'bg-accent text-accent-fg' : 'bg-muted text-ink-2 hover:text-ink')}>{t.label}</button>
            ))}
          </div>
          <div className="ticker h-[300px] overflow-hidden px-5 pb-3" style={{ maskImage: 'linear-gradient(transparent, black 6%, black 92%, transparent)' }}>
            <div key={feedTab} className={cx(shownFeed.length > 7 && 'ticker-track')}>
              {(shownFeed.length > 7 ? [...shownFeed, ...shownFeed] : shownFeed).map((f, i) => (
                <div key={i} className="feed-in flex gap-3 py-2" style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}>
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${f.tone} 15%, transparent)`, color: f.tone }}>{f.icon}</span>
                  <div className="min-w-0 text-[13px]"><div className="leading-snug">{f.text}</div><div className="text-[11px] text-ink-3">{f.at === today ? 'Today' : fmtDate(f.at)}</div></div>
                </div>
              ))}
              {!shownFeed.length && <div className="py-10 text-center text-ink-3">Nothing here yet</div>}
            </div>
          </div>
        </Panel>
      </div>

      {/* Lists row */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel delay={0} title="Recent orders" to="/orders">
          <div className="px-3 pb-3">
            {d.recentOrders.slice(0, 6).map((o, i) => (
              <Rise key={o.id} delay={120 + i * 60}>
                <Link to="/orders" className="flex items-center justify-between gap-2 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted">
                  <div className="min-w-0"><div className="truncate font-medium">{o.party?.name || o.customerName || 'Walk-in'}</div><div className="text-[12px] text-ink-3">{fmtDate(String(o.orderDate))} · {o.products?.length || 0} items</div></div>
                  <div className="flex shrink-0 items-center gap-2"><span className="tabular-nums">{inr(o.grandTotal)}</span>
                    <Badge tone={o.orderStatus === 'DISPATCHED' ? 'green' : o.orderStatus === 'COMPLETED' ? 'blue' : 'amber'}>{o.orderStatus === 'DISPATCHED' ? 'Dispatched' : o.orderStatus === 'COMPLETED' ? 'Ready' : 'Pending'}</Badge></div>
                </Link>
              </Rise>
            ))}
            {!d.recentOrders.length && <div className="py-10 text-center text-ink-3"><ShoppingCart size={18} className="mx-auto mb-1" />No orders yet</div>}
          </div>
        </Panel>

        <Panel delay={70} title={<span className="flex items-center gap-2">Low stock {lowStock.length > 0 && <Badge tone="red">{lowStock.length}</Badge>}</span>} to="/stock">
          <div className="px-5 pb-5">
            <div className="grid grid-cols-3 gap-3">
              {lowStock.slice(0, 6).map((i, idx) => {
                const pct = i.alert ? (i.qty / i.alert) * 100 : 0;
                return (
                  <Link key={idx} to="/stock" title={`${i.name || 'Item'}: ${num(i.qty, 1)} kg left, minimum ${num(i.alert)} kg`} className="group min-w-0">
                    <Tank pct={pct} color={pct < 50 ? '#ef4444' : '#f59e0b'} delay={idx * 90}>
                      <span className="rounded-md bg-surface/85 px-1.5 py-0.5 text-[12px] font-semibold tabular-nums shadow-sm">{Math.round(pct)}%</span>
                    </Tank>
                    <div className="mt-1.5 truncate text-[12.5px] font-medium group-hover:text-accent">{i.name || 'Item'}</div>
                    <div className="truncate text-[11px] text-ink-3">{num(i.qty, 0)} of {num(i.alert)} kg min</div>
                  </Link>
                );
              })}
            </div>
            {!lowStock.length && (
              <div className="flex flex-col items-center py-8 text-center text-ink-3"><Package size={20} className="mb-1 text-emerald-500" />Every item is above its minimum.</div>
            )}
          </div>
        </Panel>

        <Panel delay={140} title="Today at a glance">
          <div className="grid grid-cols-2 gap-3 px-5 pb-5">
            {[
              { l: 'Cash in today', v: q.data.cash?.totalIncome ?? 0, f: short, icon: <Wallet size={15} />, c: '#10b981', to: '/cashflow' },
              { l: 'Cash out today', v: q.data.cash?.totalExpense ?? 0, f: short, icon: <Wallet size={15} />, c: '#ef4444', to: '/cashflow' },
              { l: 'Client requests', v: waiting.length, f: count, icon: <Store size={15} />, c: '#f59e0b', to: '/client-portal' },
              { l: 'Jobs at job workers', v: sub.inProcess, f: count, icon: <Factory size={15} />, c: '#8b5cf6', to: '/subcontracting' },
              { l: 'Overdue invoices', v: k.overduePayments, f: count, icon: <AlertTriangle size={15} />, c: '#ef4444', to: '/payments' },
              { l: 'Pending invoices', v: k.pendingInvoices, f: count, icon: <ShoppingCart size={15} />, c: 'var(--accent)', to: '/invoices' },
            ].map(t => (
              <Link key={t.l} to={t.to} className="block">
                <Spotlight color={t.c} className="group lift rounded-xl border border-line p-3">
                  <span className="grid h-7 w-7 place-items-center rounded-lg transition-transform duration-300 group-hover:scale-110" style={{ background: `color-mix(in srgb, ${t.c} 15%, transparent)`, color: t.c }}>{t.icon}</span>
                  <div className="mt-2 text-[18px] font-semibold tabular-nums"><CountUp value={t.v} format={t.f} /></div>
                  <div className="text-[12px] text-ink-3">{t.l}</div>
                </Spotlight>
              </Link>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
};

export default Dashboard;
