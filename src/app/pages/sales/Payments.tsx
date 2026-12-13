import React, { useMemo, useState } from 'react';
import { BellRing, Download, IndianRupee } from 'lucide-react';
import { partyApi } from '../../../api/party';
import { paymentApi, serverMessage } from '../../../api/payment';
import type { PartyAccount, PartyAccountSummary, Payment, PaymentStatus } from '../../../types';
import { BillingType } from '../../../types';
import {
  Badge, Button, Card, DataTable, Drawer, Empty, ErrorNote, Field, PageHeader, SearchBox, Spinner, Stat, Tabs, Select, fmtDate, inr, toast, useAsync, type Tone,
} from '../../ui';
import { UnitBadge, UnitTabs, downloadBlob, fetchAllPages, floorsFor, orderNo, today, useUnit, type Floor } from './shared';

type Mode = typeof BillingType[keyof typeof BillingType];
const MODE_LABEL: Record<Mode, string> = { OFFICIAL: 'GST', OFFLINE: 'Cash' };

const DUE: Record<PaymentStatus, { label: string; tone: Tone }> = {
  OVERDUE: { label: 'Overdue', tone: 'red' },
  DUE_SOON: { label: 'Due soon', tone: 'amber' },
  UPCOMING: { label: 'Upcoming', tone: 'blue' },
};

const due = (p: Payment) => Math.max(0, (p.totalAmount || 0) - (p.receivedAmount || 0));

// Ledger range used by the original screen: everything.
const FROM = '2020-01-01';
const TO = '2099-12-31';

/* ------------------------------ By order ------------------------------ */

type PayRow = Payment & { floor: Floor; mode: Mode; party?: string };

const ByOrder: React.FC<{ partyNames: Map<number, string> }> = ({ partyNames }) => {
  const [unit, setUnit] = useUnit();
  const q = useAsync(async () => {
    // The payments endpoint ignores `mode` and returns both GST and cash rows, each tagged with its own mode.
    const jobs = floorsFor(unit).map(floor =>
      fetchAllPages(page => paymentApi.getPaymentList({ floor, page, size: 100 }))
        .then(list => list.map(p => ({ ...p, floor: (p.floor as Floor) || floor, mode: (p.mode as Mode) || BillingType.OFFICIAL }))),
    );
    const byId = new Map((await Promise.all(jobs)).flat().map(p => [p.id, p]));
    return [...byId.values()];
  }, [unit]);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<PaymentStatus | 'OPEN' | ''>('OPEN');
  const [receiving, setReceiving] = useState<PayRow | null>(null);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  const [busy, setBusy] = useState(false);

  const all: PayRow[] = useMemo(() => (q.data || []).map(p => ({
    ...p, party: p.customerName || (p.partyId ? partyNames.get(p.partyId) : undefined),
  })), [q.data, partyNames]);

  const rows = useMemo(() => all
    .filter(p => (status === 'OPEN' ? due(p) > 0 : !status || p.paymentStatus === status))
    .filter(p => `${p.party || ''} ${orderNo(p.orderId)}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate)), [all, status, search]);

  const sumDue = (s: PaymentStatus) => all.filter(p => p.paymentStatus === s).reduce((t, p) => t + due(p), 0);

  const receive = async () => {
    if (!receiving) return;
    const value = Number(amount);
    if (!(value > 0)) { toast.err('Enter the amount received'); return; }
    if (value > due(receiving) + 0.01) { toast.err(`Only ${inr(due(receiving))} is due`); return; }
    setBusy(true);
    try {
      await paymentApi.receivePayment(receiving.id, { newReceivedAmount: value, newReceivedDate: date });
      toast.ok('Payment recorded');
      setReceiving(null);
      q.reload();
    } catch {
      toast.err('Could not record the payment');
    } finally {
      setBusy(false);
    }
  };

  const remind = async (p: PayRow) => {
    try {
      await paymentApi.sendReminder(p.id);
      toast.ok(`Reminder sent${p.party ? ` to ${p.party}` : ''}`);
      q.reload();
    } catch {
      toast.err('Could not send the reminder');
    }
  };

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Overdue" value={inr(sumDue('OVERDUE'))} hint={`${all.filter(p => p.paymentStatus === 'OVERDUE' && due(p) > 0).length} orders`} />
        <Stat label="Due soon" value={inr(sumDue('DUE_SOON'))} />
        <Stat label="Upcoming" value={inr(sumDue('UPCOMING'))} />
        <Stat label="Received so far" value={inr(all.reduce((t, p) => t + (p.receivedAmount || 0), 0))} />
      </div>
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <UnitTabs value={unit} onChange={setUnit} />
          <Select className="field max-w-[170px]" value={status} onChange={e => setStatus(e.target.value as PaymentStatus | 'OPEN' | '')}>
            <option value="OPEN">Unpaid</option>
            <option value="OVERDUE">Overdue</option>
            <option value="DUE_SOON">Due soon</option>
            <option value="UPCOMING">Upcoming</option>
            <option value="">All</option>
          </Select>
          <div className="ml-auto w-full max-w-xs"><SearchBox value={search} onChange={setSearch} placeholder="Search party or order no." /></div>
        </div>
        {q.loading ? <Spinner /> : q.error ? <ErrorNote error={q.error} onRetry={q.reload} /> : (
          <DataTable
            rows={rows}
            columns={[
              { key: 'p', header: 'Party', render: p => <><div className="font-medium">{p.party || '—'}</div><div className="text-[12px] text-ink-3">{orderNo(p.orderId)}</div></> },
              { key: 'u', header: 'Unit', sort: p => p.floor, render: p => <UnitBadge floor={p.floor} /> },
              { key: 'm', header: 'Bill', render: p => <Badge>{MODE_LABEL[p.mode]}</Badge> },
              { key: 'd', header: 'Due date', render: p => fmtDate(p.dueDate) },
              { key: 't', header: 'Amount', align: 'right', render: p => inr(p.totalAmount) },
              { key: 'r', header: 'Received', align: 'right', render: p => inr(p.receivedAmount) },
              { key: 'b', header: 'Balance', align: 'right', render: p => <span className="font-semibold">{inr(due(p))}</span> },
              { key: 's', header: 'Status', render: p => due(p) <= 0 ? <Badge tone="green">Paid</Badge> : <Badge tone={DUE[p.paymentStatus]?.tone}>{DUE[p.paymentStatus]?.label}</Badge> },
              { key: 'l', header: 'Last reminder', render: p => <span className="text-ink-3">{p.lastReminder ? fmtDate(p.lastReminder) : '—'}</span> },
              {
                key: 'a', header: '', align: 'right', render: p => due(p) > 0 ? (
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="outline" icon={<IndianRupee size={13} />} onClick={() => { setReceiving(p); setAmount(String(due(p))); setDate(today()); }}>Receive</Button>
                    <Button size="sm" variant="ghost" title="Send reminder" icon={<BellRing size={14} />} onClick={() => remind(p)} />
                  </div>
                ) : null,
              },
            ]}
          />
        )}
      </Card>

      <Drawer
        open={!!receiving}
        title="Record payment"
        onClose={() => setReceiving(null)}
        footer={<><Button variant="outline" onClick={() => setReceiving(null)}>Cancel</Button><Button loading={busy} onClick={receive}>Save</Button></>}
      >
        {receiving && (
          <div className="space-y-4">
            <div className="rounded-lg bg-muted p-3">
              <div className="font-medium">{receiving.party || orderNo(receiving.orderId)}</div>
              <div className="text-[13px] text-ink-2">{orderNo(receiving.orderId)} · {MODE_LABEL[receiving.mode]} bill · balance {inr(due(receiving))}</div>
            </div>
            <Field label="Amount received (₹)"><input className="field" type="number" value={amount} onChange={e => setAmount(e.target.value)} autoFocus /></Field>
            <Field label="Date"><input className="field" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
          </div>
        )}
      </Drawer>
    </>
  );
};

/* ------------------------------ By party ------------------------------ */

// Everything here comes from the party account (/api/v1/payments/accounts): per bill type the server
// gives the opening balance, what was billed (opening + every order), what was received and what is
// still due. Nothing is added up from the party master, whose amounts already include every order.

type Side = 'official' | 'offline';
const SIDES: Side[] = ['official', 'offline'];
const SIDE_MODE: Record<Side, Mode> = { official: BillingType.OFFICIAL, offline: BillingType.OFFLINE };

const billedOf = (a: PartyAccountSummary) => a.official.billed + a.offline.billed;
const receivedOf = (a: PartyAccountSummary) => a.official.received + a.offline.received;
const openingDueOf = (a: PartyAccountSummary) => a.official.openingDue + a.offline.openingDue;
const total = (list: PartyAccountSummary[], of: (a: PartyAccountSummary) => number) => list.reduce((t, a) => t + of(a), 0);

/** Amounts below half a paisa are nothing, as on the server. */
const owed = (n: number) => n > 0.005;
/** Exact amount with paise, for the receive form where the limit matters. */
const exact = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
/** Today in the user's own time zone (the server refuses a payment dated in the future). */
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** Why the server refused, in this screen's words (it says Official / Offline for GST / cash). */
const refusal = (e: unknown) => serverMessage(e)?.replace(/\bOfficial\b/g, 'GST').replace(/\bOffline\b/g, 'cash');

const muted = (n: number, strong = false) => <span className={n === 0 ? 'text-ink-3' : strong ? 'font-semibold' : undefined}>{inr(n)}</span>;

const ByParty: React.FC = () => {
  const q = useAsync(() => paymentApi.getPartyAccounts(), []);
  const [search, setSearch] = useState('');
  const [viewingId, setViewingId] = useState<number | null>(null);
  const detail = useAsync<PartyAccount | null>(
    () => (viewingId == null ? Promise.resolve(null) : paymentApi.getPartyAccount(viewingId)),
    [viewingId],
  );
  const [receiving, setReceiving] = useState<{ partyId: number; name: string; side: Side; due: number } | null>(null);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(localToday());
  const [busy, setBusy] = useState(false);

  const all = useMemo(() => q.data || [], [q.data]);
  const rows = useMemo(() => all
    .filter(a => a.partyName.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => b.totalDue - a.totalDue || a.partyName.localeCompare(b.partyName)), [all, search]);

  // The open party: its full account once loaded, the row from the list until then.
  const account = !detail.loading && detail.data && detail.data.summary.partyId === viewingId ? detail.data : null;
  const detailFailed = !detail.loading && !!detail.error;
  const viewing = account?.summary ?? all.find(a => a.partyId === viewingId) ?? null;

  // A payment against the opening balance is a receipt like any other: it leaves the opening
  // balance as it was and counts as received, so the party's due drops by exactly this amount.
  const receiveOpening = async () => {
    if (!receiving) return;
    const value = Math.round(Number(amount) * 100) / 100;
    if (!(value > 0)) { toast.err('Enter the amount received'); return; }
    if (value > receiving.due + 0.005) { toast.err(`Only ${exact(receiving.due)} of the opening balance is due`); return; }
    if (!date) { toast.err('Enter the date the payment was received'); return; }
    if (date > localToday()) { toast.err('The payment date cannot be in the future'); return; }
    setBusy(true);
    try {
      await paymentApi.recordReceipt(receiving.partyId, {
        mode: SIDE_MODE[receiving.side],
        amount: value,
        receivedDate: date,
        allocations: [{ amount: value }], // no order: the opening balance
      });
      toast.ok('Payment recorded');
      setReceiving(null);
      q.reload();
      detail.reload();
    } catch (e) {
      toast.err(refusal(e) || 'Could not record the payment');
    } finally {
      setBusy(false);
    }
  };

  const ledgerPdf = async (a: PartyAccountSummary) => {
    try {
      downloadBlob(await paymentApi.getPartyLedgerPdf(a.partyId, FROM, TO), `${a.partyName}-ledger.pdf`);
    } catch {
      toast.err('Could not download the ledger');
    }
  };

  const owing = all.filter(a => owed(a.totalDue)).length;
  // No figures yet (still loading, or the request failed): show a dash, never a zero that looks real.
  const sum = (of: (a: PartyAccountSummary) => number) => (q.data ? inr(total(all, of)) : '—');

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Billed" value={sum(billedOf)} hint="Opening balances and every order" />
        <Stat label="Received" value={sum(receivedOf)} />
        <Stat label="Opening balance due" value={sum(openingDueOf)} hint="From before the ERP" />
        <Stat label="Total due" value={sum(a => a.totalDue)} hint={q.data ? `${owing} ${owing === 1 ? 'party owes' : 'parties owe'}` : undefined} />
      </div>
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <SearchBox value={search} onChange={setSearch} placeholder="Search party" />
          <span className="ml-auto text-[13px] text-ink-3">Party totals cover both units.</span>
        </div>
        {q.loading ? <Spinner label="Loading party accounts…" /> : q.error ? <ErrorNote error={q.error} onRetry={q.reload} /> : (
          <DataTable
            rows={rows}
            onRowClick={a => setViewingId(a.partyId)}
            empty={all.length ? undefined : <Empty title="No parties yet" hint="Add a party or raise an order and its account shows here." />}
            columns={[
              { key: 'n', header: 'Party', sort: a => a.partyName, render: a => <span className="font-medium">{a.partyName || '—'}</span> },
              { key: 'o', header: 'Orders', align: 'right', sort: a => a.orderCount, render: a => a.orderCount },
              { key: 'b', header: 'Billed', align: 'right', sort: billedOf, render: a => muted(billedOf(a)) },
              { key: 'r', header: 'Received', align: 'right', sort: receivedOf, render: a => muted(receivedOf(a)) },
              { key: 'p', header: 'Opening due', align: 'right', sort: openingDueOf, render: a => muted(openingDueOf(a)) },
              { key: 'd', header: 'Total due', align: 'right', sort: a => a.totalDue, render: a => muted(a.totalDue, true) },
            ]}
          />
        )}
      </Card>

      <Drawer
        open={viewingId != null && !receiving}
        wide
        title={viewing?.partyName || 'Party account'}
        onClose={() => setViewingId(null)}
        footer={viewing && <Button variant="outline" icon={<Download size={15} />} onClick={() => ledgerPdf(viewing)}>Ledger PDF</Button>}
      >
        {!viewing ? (detailFailed ? <ErrorNote error={detail.error} onRetry={detail.reload} /> : <Spinner />) : (
          <>
            <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([['Billed', billedOf(viewing)], ['Received', receivedOf(viewing)], ['Opening due', openingDueOf(viewing)], ['Total due', viewing.totalDue]] as const).map(([l, v]) => (
                <div key={l} className="rounded-lg bg-muted p-3"><div className="text-[12px] text-ink-3">{l}</div><div className="mt-1 font-semibold">{inr(v)}</div></div>
              ))}
            </div>
            <div className="mb-5 rounded-lg border border-line">
              <DataTable
                rows={SIDES}
                columns={[
                  { key: 'm', header: 'Bill', sort: false, render: s => <Badge>{MODE_LABEL[SIDE_MODE[s]]}</Badge> },
                  { key: 'o', header: 'Opening balance', align: 'right', sort: false, render: s => muted(viewing[s].opening) },
                  { key: 'b', header: 'Billed', align: 'right', sort: false, render: s => muted(viewing[s].billed) },
                  { key: 'r', header: 'Received', align: 'right', sort: false, render: s => muted(viewing[s].received) },
                  { key: 'd', header: 'Due', align: 'right', sort: false, render: s => muted(viewing[s].due, true) },
                ]}
              />
            </div>
            {SIDES.some(s => owed(viewing[s].openingDue)) && (
              <div className="mb-5 flex flex-wrap items-center gap-2 rounded-lg border border-line p-3">
                <span className="mr-auto text-[13px]">Opening balance still due · GST {inr(viewing.official.openingDue)} · Cash {inr(viewing.offline.openingDue)}</span>
                {SIDES.filter(s => owed(viewing[s].openingDue)).map(s => (
                  // Not while the list is being fetched again after a payment: the figure shown may be the old one
                  <Button key={s} size="sm" variant="outline" disabled={q.loading} onClick={() => {
                    setReceiving({ partyId: viewing.partyId, name: viewing.partyName, side: s, due: viewing[s].openingDue });
                    setAmount('');
                    setDate(localToday());
                  }}>{s === 'official' ? 'Receive GST' : 'Receive cash'}</Button>
                ))}
              </div>
            )}
            <h3 className="mb-2 font-semibold">Orders</h3>
            {!account ? (detailFailed ? <ErrorNote error={detail.error} onRetry={detail.reload} /> : <Spinner />) : (
              <>
                <DataTable
                  rows={account.orders}
                  pageSize={8}
                  empty={<p className="py-6 text-center text-ink-3">No orders billed to this party yet.</p>}
                  columns={[
                    { key: 'o', header: 'Order', sort: o => o.orderDate, render: o => <><div className="font-medium">{orderNo(o.orderId)}</div><div className="text-[12px] text-ink-3">{fmtDate(o.orderDate)}</div></> },
                    { key: 'g', header: 'GST bill', align: 'right', sort: o => o.official.total, render: o => inr(o.official.total) },
                    { key: 'c', header: 'Cash bill', align: 'right', sort: o => o.offline.total, render: o => inr(o.offline.total) },
                    { key: 'r', header: 'Received', align: 'right', sort: o => o.official.received + o.offline.received, render: o => inr(o.official.received + o.offline.received) },
                    { key: 'd', header: 'Due', align: 'right', sort: o => o.official.due + o.offline.due, render: o => muted(o.official.due + o.offline.due, true) },
                  ]}
                />
                {account.receipts.length > 0 && (
                  <>
                    <h3 className="mb-2 mt-5 font-semibold">Payments received</h3>
                    <DataTable
                      rows={account.receipts}
                      pageSize={6}
                      columns={[
                        { key: 'd', header: 'Date', sort: r => r.receivedDate, render: r => fmtDate(r.receivedDate) },
                        { key: 'm', header: 'Bill', sort: r => r.mode, render: r => <Badge>{MODE_LABEL[r.mode]}</Badge> },
                        { key: 'a', header: 'Amount', align: 'right', sort: r => r.amount, render: r => inr(r.amount) },
                        { key: 'f', header: 'Paid for', sort: false, render: r => <span className="text-ink-2">{r.allocations.map(a => (a.orderId == null ? 'Opening balance' : orderNo(a.orderId))).join(', ') || '—'}</span> },
                      ]}
                    />
                  </>
                )}
              </>
            )}
          </>
        )}
      </Drawer>

      <Drawer
        open={!!receiving}
        title={`Receive ${receiving?.side === 'official' ? 'GST' : 'cash'} opening balance`}
        onClose={() => setReceiving(null)}
        footer={<><Button variant="outline" onClick={() => setReceiving(null)}>Cancel</Button><Button loading={busy} onClick={receiveOpening}>Save</Button></>}
      >
        {receiving && (
          <div className="space-y-4">
            <div className="rounded-lg bg-muted p-3">
              <div className="font-medium">{receiving.name}</div>
              <div className="text-[13px] text-ink-2">Opening balance still due {exact(receiving.due)}</div>
            </div>
            <Field label="Amount received (₹)"><input className="field" type="number" min="0" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} autoFocus /></Field>
            <Field label="Date"><input className="field" type="date" max={localToday()} value={date} onChange={e => setDate(e.target.value)} /></Field>
          </div>
        )}
      </Drawer>
    </>
  );
};

/* -------------------------------- Page -------------------------------- */

const Payments: React.FC = () => {
  const [view, setView] = useState('order');
  // Party names for the By order tab; By party reads the accounts itself.
  const parties = useAsync(() => partyApi.getAllParties(), []);
  const names = useMemo(() => new Map((parties.data || []).map(p => [p.partyId, p.name])), [parties.data]);

  return (
    <>
      <PageHeader
        title="Payments"
        subtitle="What customers owe, and reminders for what's due."
        actions={<Tabs value={view} onChange={setView} tabs={[{ id: 'order', label: 'By order' }, { id: 'party', label: 'By party' }]} />}
      />
      {view === 'party' ? <ByParty />
        : parties.error ? <ErrorNote error={parties.error} onRetry={parties.reload} />
          : <ByOrder partyNames={names} />}
    </>
  );
};

export default Payments;
