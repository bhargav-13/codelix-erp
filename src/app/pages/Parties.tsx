import React, { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Trash2 } from 'lucide-react';
import { partyApi } from '../../api/party';
import { paymentApi, serverMessage } from '../../api/payment';
import type { OrderByPartyResponse, Party, PartyAccountSummary } from '../../types';
import { normalizeDates } from './sales/shared';
import {
  Badge, Button, Card, Confirm, DataTable, Drawer, ErrorNote, Field, PageHeader, SearchBox, Spinner, fmtDate, inr, toast, useAsync,
} from '../ui';

type Form = { name: string; officialAmount: string; offlineAmount: string };
const EMPTY: Form = { name: '', officialAmount: '0', offlineAmount: '0' };

// Billed, received and due come from the party account (/api/v1/payments/accounts), the same
// figures the Payments page shows. The party master's own amounts are the opening balance plus
// every order billed and never drop when a payment comes in, so they are not shown as a balance.
const billedOf = (a: PartyAccountSummary) => a.official.billed + a.offline.billed;
const receivedOf = (a: PartyAccountSummary) => a.official.received + a.offline.received;

/** Live module — reads and writes parties on the backend. */
const Parties: React.FC = () => {
  const list = useAsync(() => partyApi.getAllParties(), []);
  const accounts = useAsync(() => paymentApi.getPartyAccounts(), []);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Party | 'new' | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  // The opening balances the edit form started from; null when the party's account is not loaded.
  const [opening, setOpening] = useState<{ official: number; offline: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Party | null>(null);
  const [viewing, setViewing] = useState<Party | null>(null);
  const orders = useAsync<OrderByPartyResponse | null>(
    () => (viewing ? partyApi.getOrdersByPartyName(viewing.name).then(normalizeDates) : Promise.resolve(null)),
    [viewing?.partyId],
  );

  const accountById = useMemo(() => new Map((accounts.data || []).map(a => [a.partyId, a])), [accounts.data]);
  const accountOf = (p: Party) => accountById.get(p.partyId);

  const rows = useMemo(
    () => (list.data || []).filter(p => p.name.toLowerCase().includes(search.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name)),
    [list.data, search],
  );
  const totalDue = rows.reduce((s, p) => s + (accountById.get(p.partyId)?.totalDue || 0), 0);

  // A money cell: the figure once the accounts are in, a dash for a party without one.
  const money = (p: Party, of: (a: PartyAccountSummary) => number, strong = false) => {
    const a = accountOf(p);
    if (!a) return <span className="text-ink-3">{accounts.loading ? '…' : '—'}</span>;
    const v = of(a);
    return <span className={v === 0 ? 'text-ink-3' : strong ? 'font-semibold' : undefined}>{inr(v)}</span>;
  };
  const sortBy = (of: (a: PartyAccountSummary) => number) => (p: Party) => {
    const a = accountOf(p);
    return a ? of(a) : null;
  };

  const reload = () => { list.reload(); accounts.reload(); };

  const openForm = (p: Party | 'new') => {
    setEditing(p);
    // While the accounts are being fetched again (right after a save) the figures on hand may be the
    // old ones, and a change worked out from an old opening balance would be applied twice.
    const a = p === 'new' || accounts.loading ? undefined : accountOf(p);
    setOpening(a ? { official: a.official.opening, offline: a.offline.opening } : null);
    setForm(p === 'new' ? EMPTY : { name: p.name, officialAmount: String(a?.official.opening ?? 0), offlineAmount: String(a?.offline.opening ?? 0) });
  };

  const save = async () => {
    if (!form.name.trim()) { toast.err('Party name is required'); return; }
    const official = Number(form.officialAmount) || 0;
    const offline = Number(form.offlineAmount) || 0;
    setSaving(true);
    try {
      if (editing === 'new') {
        await partyApi.createParty({ name: form.name.trim(), officialAmount: official, offlineAmount: offline });
      } else if (editing) {
        // Only the change in the opening balance is sent, so what the party's orders billed stays as it is.
        await partyApi.editParty(editing.partyId, {
          name: form.name.trim(),
          officialOpeningChange: opening ? official - opening.official : 0,
          offlineOpeningChange: opening ? offline - opening.offline : 0,
        });
      }
      toast.ok(editing === 'new' ? 'Party added' : 'Party updated');
      setEditing(null);
      reload();
    } catch (e) {
      toast.err(serverMessage(e) || 'Could not save the party');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await partyApi.deleteParty(deleting.partyId);
      toast.ok('Party deleted');
      setDeleting(null);
      reload();
    } catch {
      toast.err('Could not delete — the party may have orders');
    } finally {
      setSaving(false);
    }
  };

  const downloadPdf = async (p: Party) => {
    try {
      const blob = await partyApi.downloadPartyPdf(p.name);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${p.name}-statement.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.err('Could not download the statement');
    }
  };

  const account = viewing ? accountOf(viewing) : undefined;
  const showOpening = editing === 'new' || !!opening;

  return (
    <>
      <PageHeader
        title="Parties"
        subtitle={!list.data ? 'Customers and their balances'
          : `${rows.length} ${rows.length === 1 ? 'party' : 'parties'}${accounts.data ? ` · ${inr(totalDue)} total due` : ''}`}
        actions={<Button icon={<Plus size={16} />} onClick={() => openForm('new')}>Add party</Button>}
      />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <SearchBox value={search} onChange={setSearch} placeholder="Search parties" />
          {!!accounts.error && !accounts.loading && (
            <span className="flex items-center gap-2 text-[13px] text-ink-3">
              Balances couldn't be loaded.
              <Button size="sm" variant="outline" onClick={accounts.reload}>Try again</Button>
            </span>
          )}
        </div>
        {list.loading ? <Spinner /> : list.error ? <ErrorNote error={list.error} onRetry={list.reload} /> : (
          <DataTable
            rows={rows}
            onRowClick={setViewing}
            columns={[
              { key: 'name', header: 'Party', sort: p => p.name, render: p => <span className="font-medium">{p.name}</span> },
              { key: 'billed', header: 'Billed', align: 'right', sort: sortBy(billedOf), render: p => money(p, billedOf) },
              { key: 'received', header: 'Received', align: 'right', sort: sortBy(receivedOf), render: p => money(p, receivedOf) },
              { key: 'due', header: 'Due', align: 'right', sort: sortBy(a => a.totalDue), render: p => money(p, a => a.totalDue, true) },
              {
                key: 'act', header: '', align: 'right', render: p => (
                  <div className="flex justify-end gap-1" onClick={e => e.stopPropagation()}>
                    <Button size="sm" variant="ghost" icon={<Pencil size={14} />} onClick={() => openForm(p)} />
                    <Button size="sm" variant="ghost" icon={<Trash2 size={14} />} onClick={() => setDeleting(p)} />
                  </div>
                ),
              },
            ]}
          />
        )}
      </Card>

      <Drawer
        open={editing !== null}
        title={editing === 'new' ? 'Add party' : 'Edit party'}
        onClose={() => setEditing(null)}
        footer={<><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button loading={saving} onClick={save}>Save</Button></>}
      >
        <div className="space-y-4">
          <Field label="Party name"><input className="field" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} autoFocus /></Field>
          {showOpening ? (
            <>
              <Field label="Opening GST balance (₹)"><input className="field" type="number" value={form.officialAmount} onChange={e => setForm({ ...form, officialAmount: e.target.value })} /></Field>
              <Field label="Opening cash balance (₹)"><input className="field" type="number" value={form.offlineAmount} onChange={e => setForm({ ...form, offlineAmount: e.target.value })} /></Field>
              <p className="text-[12px] text-ink-3">What the party owed before you started using the ERP. Orders and payments are added on top of it automatically.</p>
            </>
          ) : (
            <p className="text-[13px] text-ink-3">This party's balances aren't loaded right now, so only the name can be changed here.</p>
          )}
        </div>
      </Drawer>

      <Drawer
        open={!!viewing}
        title={viewing?.name || ''}
        onClose={() => setViewing(null)}
        wide
        footer={viewing && <Button variant="outline" icon={<Download size={15} />} onClick={() => downloadPdf(viewing)}>Statement PDF</Button>}
      >
        {viewing && (
          <>
            {account ? (
              <>
                <div className="mb-2 grid grid-cols-3 gap-3">
                  {([
                    ['Billed', billedOf(account), account.official.billed, account.offline.billed],
                    ['Received', receivedOf(account), account.official.received, account.offline.received],
                    ['Due', account.totalDue, account.official.due, account.offline.due],
                  ] as const).map(([l, v, gst, cash]) => (
                    <div key={l} className="rounded-lg bg-muted p-3">
                      <div className="text-[12px] text-ink-3">{l}</div>
                      <div className="mt-1 font-semibold">{inr(v)}</div>
                      <div className="mt-0.5 text-[12px] text-ink-3">GST {inr(gst)} · Cash {inr(cash)}</div>
                    </div>
                  ))}
                </div>
                <p className="mb-5 text-[12px] text-ink-3">
                  Billed includes the opening balance: GST {inr(account.official.opening)} · Cash {inr(account.offline.opening)}.
                </p>
              </>
            ) : (
              <div className="mb-5 flex flex-wrap items-center gap-2 rounded-lg bg-muted p-3 text-[13px] text-ink-2">
                {accounts.loading ? 'Loading balances…' : (
                  <>
                    <span className="mr-auto">This party's balances couldn't be loaded.</span>
                    <Button size="sm" variant="outline" onClick={accounts.reload}>Try again</Button>
                  </>
                )}
              </div>
            )}
            <h3 className="mb-2 font-semibold">Orders</h3>
            {orders.loading ? <Spinner /> : (
              <DataTable
                rows={orders.data?.orders || []}
                pageSize={8}
                empty={<p className="py-6 text-center text-ink-3">No orders for this party yet.</p>}
                columns={[
                  { key: 'd', header: 'Date', render: o => fmtDate(o.orderDate) },
                  { key: 'inv', header: 'Invoice', render: o => <Badge>#{o.officialInvoiceId || o.offlineInvoiceId || '—'}</Badge> },
                  { key: 'b', header: 'GST bill', align: 'right', render: o => inr(o.officialTotalAmount) },
                  { key: 'c', header: 'Cash bill', align: 'right', render: o => inr(o.offlineTotalAmount) },
                ]}
              />
            )}
          </>
        )}
      </Drawer>

      <Confirm
        open={!!deleting}
        title="Delete party?"
        message={`${deleting?.name} will be removed permanently.`}
        busy={saving}
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
      />
    </>
  );
};

export default Parties;
