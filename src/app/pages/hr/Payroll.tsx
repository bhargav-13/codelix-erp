import React, { useMemo, useState } from 'react';
import { Download, Lock, LockOpen } from 'lucide-react';
import { attendance, computePayroll, employees, leaves, payrollRuns, shifts, toRunLine, type PayrollRunLine } from '../../data/hr';
import { getUserRoles } from '../../../lib/auth';
import { useSettings } from '../../settings';
import { Badge, Button, Card, Confirm, DataTable, Drawer, Modal, PageHeader, Stat, fmtDate, inr, num, toast } from '../../ui';
import { downloadPayslip } from './payslipPdf';

const pad = (n: number) => String(n).padStart(2, '0');
const ym = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
/** yyyy-mm. Browsers without a month picker show a plain text box, and a half-typed month must not be used or finalised. */
const isMonth = (m: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
const monthLabel = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, (mo || 1) - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
};

/** The signed-in user's name from the session token, for the "finalised by" stamp. */
const signedInUser = (): string => {
  try {
    const part = (localStorage.getItem('accessToken') || '').split('.')[1];
    const sub = part ? JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))).sub : '';
    return typeof sub === 'string' ? sub : '';
  } catch { return ''; }
};

const Payroll: React.FC = () => {
  const emps = employees.use();
  const att = attendance.use();
  const leaveList = leaves.use();
  const shiftList = shifts.use();
  const runs = payrollRuns.use();
  const { settings } = useSettings();
  const thisMonth = ym(new Date());
  const lastMonth = (() => { const d = new Date(); d.setDate(0); return ym(d); })();
  const [month, setMonth] = useState(lastMonth);
  const [slip, setSlip] = useState<PayrollRunLine | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [reopening, setReopening] = useState(false);

  const roles = getUserRoles();
  const canManage = !roles.length || roles.includes('ROLE_ADMIN') || roles.includes('ROLE_OWNER');

  // A finalised month shows its stored snapshot; any other month is calculated live.
  const run = runs.find(r => r.month === month);
  const live = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    return computePayroll(y, m - 1, emps, att, leaveList, shiftList).map(toRunLine);
  }, [month, emps, att, leaveList, shiftList]);
  const lines = run ? run.lines : live;

  const sum = (k: 'gross' | 'pf' | 'esic' | 'pt' | 'net') => lines.reduce((s, l) => s + l[k], 0);
  const deductions = sum('pf') + sum('esic') + sum('pt');
  const inProgress = month === thisMonth;

  const finalise = () => {
    setConfirming(false);
    if (payrollRuns.all().some(r => r.month === month)) { toast.err(`${monthLabel(month)} is already finalised`); return; }
    payrollRuns.create({
      month, finalisedAt: new Date().toISOString(), finalisedBy: signedInUser(),
      employees: live.length, gross: sum('gross'), deductions, net: sum('net'), lines: live,
    });
    toast.ok(`Payroll finalised for ${monthLabel(month)}`);
  };

  const company = { name: settings.companyName, tagline: settings.tagline, accent: settings.accent };
  const sortedRuns = [...runs].sort((a, b) => b.month.localeCompare(a.month));

  return (
    <>
      <PageHeader
        title="Payroll"
        subtitle={run
          ? `${monthLabel(month)} · finalised on ${fmtDate(run.finalisedAt)}${run.finalisedBy ? ` by ${run.finalisedBy}` : ''}. Figures are locked.`
          : `${monthLabel(month)} · calculated live from attendance and approved leave${inProgress ? ', up to today' : ''}.`}
        badge={run ? <Badge tone="green">Finalised</Badge> : <Badge tone="amber">Draft</Badge>}
        actions={<>
          <input type="month" className="field h-9 w-[170px]" value={month} max={thisMonth} onChange={e => isMonth(e.target.value) && e.target.value <= thisMonth && setMonth(e.target.value)} />
          {canManage && (run
            ? <Button variant="outline" icon={<LockOpen size={15} />} onClick={() => setReopening(true)}>Re-open month</Button>
            : <Button icon={<Lock size={15} />} disabled={!live.length} onClick={() => setConfirming(true)}>Finalise month</Button>)}
        </>}
      />
      <div className="mb-4 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Employees paid" value={lines.length} />
        <Stat label="Gross salary" value={inr(sum('gross'))} />
        <Stat label="Deductions (PF · ESIC · PT)" value={inr(deductions)} />
        <Stat label="Net payable" value={inr(sum('net'))} />
      </div>
      <Card>
        <DataTable
          rows={lines}
          pageSize={15}
          onRowClick={setSlip}
          columns={[
            { key: 'e', header: 'Employee', sort: l => l.name, render: l => <><div className="font-medium">{l.name}</div><div className="text-[12px] text-ink-3">{l.code} · {l.department}</div></> },
            { key: 'p', header: 'Present', align: 'right', render: l => l.present + l.late },
            { key: 'h', header: 'Half', align: 'right', render: l => l.halfDays },
            { key: 'l', header: 'Leave', align: 'right', render: l => l.leave },
            { key: 'a', header: 'Absent', align: 'right', render: l => l.absent },
            { key: 'd', header: 'Payable days', align: 'right', render: l => num(l.payableDays, 1) },
            { key: 'g', header: 'Gross', align: 'right', render: l => inr(l.gross) },
            { key: 'x', header: 'Deductions', align: 'right', render: l => inr(l.pf + l.esic + l.pt) },
            { key: 'n', header: 'Net pay', align: 'right', sort: l => l.net, render: l => <span className="font-semibold">{inr(l.net)}</span> },
          ]}
        />
      </Card>
      <p className="mt-3 text-[12px] text-ink-3">
        Payable days = present + late + half days × 0.5 + approved leave + weekly offs. Gross = monthly salary ÷ days in the month × payable days.
        For regular staff: PF 12% of basic (half of gross, capped at ₹15,000), ESIC 0.75% when salary is up to ₹21,000, professional tax ₹200 when gross is ₹12,000 or more.
        Click a row for the salary slip.
      </p>

      <Card className="mt-6" title="Finalised months">
        {sortedRuns.length ? (
          <DataTable
            rows={sortedRuns}
            pageSize={6}
            onRowClick={r => setMonth(r.month)}
            columns={[
              { key: 'm', header: 'Month', sort: r => r.month, render: r => <span className="font-medium">{monthLabel(r.month)}</span> },
              { key: 'f', header: 'Finalised', sort: r => r.finalisedAt, render: r => <>{fmtDate(r.finalisedAt)}{r.finalisedBy && <span className="text-ink-3"> · {r.finalisedBy}</span>}</> },
              { key: 'e', header: 'Employees', align: 'right', render: r => r.employees },
              { key: 'g', header: 'Gross', align: 'right', render: r => inr(r.gross) },
              { key: 'x', header: 'Deductions', align: 'right', render: r => inr(r.deductions) },
              { key: 'n', header: 'Net paid', align: 'right', render: r => <span className="font-semibold">{inr(r.net)}</span> },
            ]}
          />
        ) : (
          <p className="px-5 pb-5 text-ink-3">
            No month is finalised yet. Finalising stores the payroll for that month, so later attendance or salary changes no longer alter it.
          </p>
        )}
      </Card>

      <Drawer
        open={!!slip}
        title="Salary slip"
        onClose={() => setSlip(null)}
        wide
        footer={<Button variant="outline" icon={<Download size={15} />} onClick={() => slip && downloadPayslip(slip, month, monthLabel(month), company, run?.finalisedAt)}>Download PDF</Button>}
      >
        {slip && (
          <div id="payslip" className="rounded-xl border border-line p-6">
            <div className="flex items-start justify-between border-b border-line pb-4">
              <div>
                <div className="text-[18px] font-semibold">{settings.companyName}</div>
                <div className="text-ink-3">Salary slip · {monthLabel(month)}{run ? '' : ' · draft'}</div>
              </div>
              <div className="text-right">
                <div className="font-semibold">{slip.name}</div>
                <div className="text-[12px] text-ink-3">{slip.code} · {slip.designation}</div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 py-4 text-center sm:grid-cols-6">
              {([['Present', slip.present + slip.late], ['Half day', slip.halfDays], ['Leave', slip.leave], ['Week off', slip.weekOff], ['Absent', slip.absent], ['Payable', slip.payableDays]] as const).map(([l, v]) => (
                <div key={l} className="rounded-lg bg-muted p-2"><div className="text-[11px] text-ink-3">{l}</div><div className="font-semibold">{num(v, 1)}</div></div>
              ))}
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <div className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-ink-3">Earnings</div>
                <Row l="Monthly salary" v={slip.monthlySalary} />
                <Row l="Earned for payable days" v={slip.gross} strong />
              </div>
              <div>
                <div className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-ink-3">Deductions</div>
                <Row l="Provident fund" v={slip.pf} />
                <Row l="ESIC" v={slip.esic} />
                <Row l="Professional tax" v={slip.pt} />
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between rounded-lg bg-accent-soft px-4 py-3">
              <span className="font-medium">Net pay</span>
              <span className="text-[20px] font-semibold text-accent">{inr(slip.net)}</span>
            </div>
          </div>
        )}
      </Drawer>

      <Modal open={confirming} onClose={() => setConfirming(false)}>
        <h2 className="text-[16px] font-semibold">Finalise {monthLabel(month)}?</h2>
        <p className="mt-2 text-ink-2">
          Payroll for {live.length} employees, net {inr(sum('net'))}, is stored as it stands now. Later attendance, leave or salary changes will not alter it.
        </p>
        {inProgress && <p className="mt-2 text-amber-700 dark:text-amber-400">This month is not over: only days up to today are counted.</p>}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setConfirming(false)}>Cancel</Button>
          <Button icon={<Lock size={15} />} onClick={finalise}>Finalise</Button>
        </div>
      </Modal>

      <Confirm
        open={reopening}
        title={`Re-open ${monthLabel(month)}?`}
        message="The finalised payroll for this month is deleted and the month is calculated from attendance again."
        onCancel={() => setReopening(false)}
        onConfirm={() => { if (run) payrollRuns.remove(run.id); setReopening(false); setSlip(null); toast.ok('Month re-opened'); }}
      />
    </>
  );
};

const Row: React.FC<{ l: string; v: number; strong?: boolean }> = ({ l, v, strong }) => (
  <div className="flex justify-between border-b border-line py-1.5 last:border-0">
    <span className="text-ink-2">{l}</span>
    <span className={strong ? 'font-semibold' : ''}>{inr(v)}</span>
  </div>
);

export default Payroll;
