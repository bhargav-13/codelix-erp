import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Plus, ScanFace, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  addDays, approvedLeaveDays, attendance, dayStatus, employees, indexAttendance, iso, leaves, shiftOf, shifts,
  statusFromTimes, workedMinutes, type Attendance, type AttendanceStatus, type DayStatus, units,
} from '../../data/hr';
import { getUserRoles } from '../../../lib/auth';
import { Badge, Button, Card, Confirm, DataTable, Drawer, Field, PageHeader, SearchBox, Select, Stat, Tabs, cx, fmtDate, toast, type Tone } from '../../ui';

const STATUS: Record<AttendanceStatus, { label: string; tone: Tone; short: string }> = {
  PRESENT: { label: 'Present', tone: 'green', short: 'P' },
  LATE: { label: 'Late', tone: 'amber', short: 'L' },
  HALF_DAY: { label: 'Half day', tone: 'blue', short: 'H' },
  ABSENT: { label: 'Absent', tone: 'red', short: 'A' },
  LEAVE: { label: 'Leave', tone: 'accent', short: 'LV' },
  WEEK_OFF: { label: 'Week off', tone: 'gray', short: 'WO' },
};
const WORKED: AttendanceStatus[] = ['PRESENT', 'LATE', 'HALF_DAY'];
const isMarked = (s: DayStatus): s is AttendanceStatus => s !== 'NOT_PUNCHED' && s !== 'NONE';

const hours = (a?: Attendance) => {
  const m = workedMinutes(a?.inTime, a?.outTime);
  return m == null ? '—' : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
};

interface Editor { employeeId: number; date: string; adding: boolean }
interface Form { status: AttendanceStatus; inTime: string; outTime: string; note: string }

const AttendancePage: React.FC = () => {
  const emps = employees.use();
  const att = attendance.use();
  const unitList = units.use();
  const unitName = (id?: number) => unitList.find(u => u.id === id)?.name;
  const leaveList = leaves.use();
  const shiftList = shifts.use();
  const today = iso(new Date());
  const [view, setView] = useState('day');
  const [search, setSearch] = useState('');
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [editor, setEditor] = useState<Editor | null>(null);
  const [form, setForm] = useState<Form>({ status: 'PRESENT', inTime: '', outTime: '', note: '' });
  const [removing, setRemoving] = useState<Attendance | null>(null);

  // Corrections are for admins and owners. A session without role information is not locked out.
  const roles = getUserRoles();
  const canManage = !roles.length || roles.includes('ROLE_ADMIN') || roles.includes('ROLE_OWNER');

  const byKey = useMemo(() => indexAttendance(att), [att]);
  const leaveDays = useMemo(() => approvedLeaveDays(leaveList), [leaveList]);
  const statusOf = (employeeId: number, d: string): DayStatus => {
    const e = emps.find(x => x.id === employeeId);
    return e ? dayStatus(e, d, byKey.get(`${employeeId}|${d}`), { shift: shiftOf(e, shiftList), leaveDays, today }) : 'NONE';
  };

  const active = emps.filter(e => e.active && e.name.toLowerCase().includes(search.toLowerCase()));
  const dayRows = active.map(e => ({ e, a: byKey.get(`${e.id}|${date}`), s: statusOf(e.id, date) }));
  const count = (s: DayStatus) => dayRows.filter(r => r.s === s).length;

  const [y, m] = month.split('-').map(Number);
  const days = Array.from({ length: new Date(y, m, 0).getDate() || 0 }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);

  /** Open the correction form for one person on one day, filled from what is recorded (or the shift times). */
  const openEditor = (employeeId: number, d: string, adding = false) => {
    const e = emps.find(x => x.id === employeeId);
    const row = byKey.get(`${employeeId}|${d}`);
    const shift = shiftOf(e, shiftList);
    const s = statusOf(employeeId, d);
    setEditor({ employeeId, date: d, adding });
    setForm(row
      ? { status: isMarked(s) ? s : row.status, inTime: row.inTime ?? '', outTime: row.outTime ?? '', note: row.note ?? '' }
      : isMarked(s) && !WORKED.includes(s)
        ? { status: s, inTime: '', outTime: '', note: '' }
        : { status: 'PRESENT', inTime: shift?.start ?? '09:00', outTime: shift?.end ?? '18:00', note: '' });
  };

  const editEmp = editor ? emps.find(e => e.id === editor.employeeId) : undefined;
  const editRow = editor ? byKey.get(`${editor.employeeId}|${editor.date}`) : undefined;
  const editShift = shiftOf(editEmp, shiftList);
  const worked = WORKED.includes(form.status);

  const save = () => {
    if (!editor || !editEmp) { toast.err('Pick an employee'); return; }
    if (!editor.date || editor.date > today) { toast.err('Pick a date up to today'); return; }
    if (worked && !form.inTime) { toast.err('In time is needed for a worked day'); return; }
    const overnight = !!editShift && editShift.end <= editShift.start;
    if (worked && form.outTime && form.outTime <= form.inTime && !overnight) { toast.err('Out time must be after the in time'); return; }
    const patch = {
      status: form.status,
      inTime: worked ? form.inTime : undefined,
      outTime: worked && form.outTime ? form.outTime : undefined,
      source: 'MANUAL' as const,
      note: form.note.trim() || undefined,
      editedAt: new Date().toISOString(),
    };
    if (editRow) attendance.update(editRow.id, patch);
    else attendance.create({ employeeId: editor.employeeId, date: editor.date, ...patch });
    toast.ok(`Attendance saved for ${editEmp.name}`);
    setEditor(null);
  };

  const sourceText = (a: Attendance | undefined, s: DayStatus) => {
    if (a && (a.inTime || a.status === s)) return a.source === 'FACE' ? 'Face kiosk' : a.source === 'MANUAL' ? 'Manual' : 'Sample data';
    return s === 'LEAVE' ? 'Approved leave' : s === 'WEEK_OFF' ? 'Weekly off' : s === 'ABSENT' ? 'No punch' : '';
  };

  return (
    <>
      <PageHeader
        title="Attendance"
        subtitle="Punches from the face kiosk and manual entries. Approved leave and weekly offs are filled in automatically."
        actions={<>
          {canManage && <Button variant="outline" icon={<Plus size={16} />} onClick={() => openEditor(0, view === 'day' && date <= today ? date : today, true)}>Add manual entry</Button>}
          <Link to="/hr/kiosk"><Button variant="outline" icon={<ScanFace size={16} />}>Open kiosk</Button></Link>
        </>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs value={view} onChange={setView} tabs={[{ id: 'day', label: 'Daily' }, { id: 'month', label: 'Monthly register' }]} />
        {view === 'day' ? (
          <div className="flex items-center gap-1">
            <Button size="sm" variant="outline" icon={<ChevronLeft size={14} />} onClick={() => setDate(addDays(date, -1))} />
            <input type="date" className="field h-8 w-[150px]" value={date} max={today} onChange={e => e.target.value && e.target.value <= today && setDate(e.target.value)} />
            <Button size="sm" variant="outline" icon={<ChevronRight size={14} />} disabled={date >= today} onClick={() => setDate(addDays(date, 1))} />
            {date !== today && <Button size="sm" variant="ghost" onClick={() => setDate(today)}>Today</Button>}
          </div>
        ) : (
          <input type="month" className="field h-8 w-[160px]" value={month} max={today.slice(0, 7)} onChange={e => /^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value) && e.target.value <= today.slice(0, 7) && setMonth(e.target.value)} />
        )}
        <div className="ml-auto"><SearchBox value={search} onChange={setSearch} placeholder="Search employee" /></div>
      </div>

      {view === 'day' ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-4 md:grid-cols-4">
            <Stat label="Present" value={count('PRESENT') + count('LATE') + count('HALF_DAY')} hint={`of ${active.length} employees`} />
            <Stat label="Late" value={count('LATE')} />
            <Stat label="On leave" value={count('LEAVE')} />
            <Stat label={date === today ? 'Absent / not punched yet' : 'Absent'} value={count('ABSENT') + count('NOT_PUNCHED')} />
          </div>
          <Card>
            <DataTable
              rows={dayRows}
              pageSize={15}
              onRowClick={canManage ? r => openEditor(r.e.id, date) : undefined}
              columns={[
                { key: 'n', header: 'Employee', sort: r => r.e.name, render: r => <><div className="font-medium">{r.e.name}</div><div className="text-[12px] text-ink-3">{r.e.code} · {r.e.department}</div></> },
                { key: 'i', header: 'In', render: r => r.a?.inTime || '—' },
                { key: 'o', header: 'Out', render: r => r.a?.outTime || '—' },
                { key: 'h', header: 'Hours', render: r => hours(r.a) },
                {
                  key: 's', header: 'Status', sort: r => r.s,
                  render: r => isMarked(r.s) ? <Badge tone={STATUS[r.s].tone}>{STATUS[r.s].label}</Badge> : r.s === 'NOT_PUNCHED' ? <Badge>Not punched</Badge> : <span className="text-ink-3">—</span>,
                },
                { key: 'src', header: 'Source', render: r => <span title={r.a?.note}>{sourceText(r.a, r.s)}{r.a?.note ? ' · note' : ''}</span> },
                ...(unitList.length ? [{
                  key: 'unit', header: 'Unit',
                  render: (r: (typeof dayRows)[number]) => (
                    <span className="inline-flex items-center gap-1.5">
                      {unitName(r.a?.unitId ?? r.e.unitId ?? undefined) ?? <span className="text-ink-3">—</span>}
                      {r.a?.outside && <Badge tone="amber">Outside</Badge>}
                    </span>
                  ),
                }] : []),
                ...(canManage ? [{
                  key: 'e', header: '', align: 'right' as const, sort: false as const,
                  render: (r: (typeof dayRows)[number]) => (
                    <div onClick={ev => ev.stopPropagation()}><Button size="sm" variant="ghost" icon={<Pencil size={14} />} title="Correct this day" onClick={() => openEditor(r.e.id, date)} /></div>
                  ),
                }] : []),
              ]}
            />
          </Card>
          <p className="mt-3 text-[12px] text-ink-3">
            {fmtDate(date)} · {canManage ? 'Click a row to correct the day.' : 'Only an admin or owner can correct attendance.'}
          </p>
        </>
      ) : (
        <>
          <Card>
            <div className="overflow-x-auto">
              <table className="text-[12px]">
                <thead>
                  <tr className="border-b border-line text-ink-3">
                    <th className="sticky left-0 bg-surface px-4 py-2 text-left font-medium">Employee</th>
                    {days.map(d => <th key={d} className="px-1 py-2 font-medium">{Number(d.slice(8))}</th>)}
                    <th className="px-3 py-2 font-medium" title="Days present (a half day counts 0.5)">P</th>
                    <th className="px-3 py-2 font-medium" title="Days absent">A</th>
                  </tr>
                </thead>
                <tbody>
                  {active.map(e => {
                    let p = 0;
                    let ab = 0;
                    return (
                      <tr key={e.id} className="border-b border-line last:border-0">
                        <td className="sticky left-0 whitespace-nowrap bg-surface px-4 py-1.5 font-medium">{e.name}</td>
                        {days.map(d => {
                          const s = statusOf(e.id, d);
                          if (s === 'PRESENT' || s === 'LATE') p += 1;
                          if (s === 'HALF_DAY') p += 0.5;
                          if (s === 'ABSENT') ab += 1;
                          const editable = canManage && d <= today;
                          return (
                            <td
                              key={d}
                              className={cx('px-0.5 py-1 text-center', editable && 'cursor-pointer hover:bg-muted')}
                              title={editable ? `${e.name} · ${fmtDate(d)}${isMarked(s) ? ` · ${STATUS[s].label}` : ''}` : undefined}
                              onClick={editable ? () => openEditor(e.id, d) : undefined}
                            >
                              {isMarked(s) ? (
                                <span className={cx('inline-block min-w-[22px] rounded px-0.5 py-0.5 text-[10px] font-semibold',
                                  s === 'PRESENT' && 'bg-emerald-500/15 text-emerald-600',
                                  s === 'LATE' && 'bg-amber-500/15 text-amber-700',
                                  s === 'HALF_DAY' && 'bg-sky-500/15 text-sky-700',
                                  s === 'ABSENT' && 'bg-red-500/15 text-red-600',
                                  s === 'LEAVE' && 'bg-accent-soft text-accent',
                                  s === 'WEEK_OFF' && 'bg-muted text-ink-3')}
                                >{STATUS[s].short}</span>
                              ) : <span className="text-ink-3">·</span>}
                            </td>
                          );
                        })}
                        <td className="px-3 text-center font-semibold">{p}</td>
                        <td className="px-3 text-center font-semibold text-ink-2">{ab}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
          <p className="mt-3 text-[12px] text-ink-3">
            P present · L late · H half day · A absent · LV leave · WO week off.{canManage ? ' Click a day to correct it.' : ''}
          </p>
        </>
      )}

      <Drawer
        open={!!editor}
        title={editor?.adding ? 'Add manual entry' : 'Correct attendance'}
        onClose={() => setEditor(null)}
        footer={<>
          {editRow && <Button variant="ghost" className="mr-auto" icon={<Trash2 size={15} />} onClick={() => setRemoving(editRow)}>Remove entry</Button>}
          <Button variant="outline" onClick={() => setEditor(null)}>Cancel</Button>
          <Button onClick={save}>Save</Button>
        </>}
      >
        {editor && (
          <div className="space-y-4">
            {editor.adding ? (
              <>
                <Field label="Employee">
                  <Select className="field" value={editor.employeeId || ''} onChange={e => openEditor(Number(e.target.value), editor.date, true)} placeholder="Pick the employee">
                    {emps.filter(e => e.active).map(e => <option key={e.id} value={e.id} data-hint={`${e.code} · ${e.department}`}>{e.name}</option>)}
                  </Select>
                </Field>
                <Field label="Date">
                  <input type="date" className="field" value={editor.date} max={today} onChange={e => e.target.value && openEditor(editor.employeeId, e.target.value, true)} />
                </Field>
              </>
            ) : (
              <div>
                <div className="text-[15px] font-semibold">{editEmp?.name}</div>
                <div className="text-[13px] text-ink-3">{editEmp?.code} · {fmtDate(editor.date)}</div>
              </div>
            )}
            {editEmp && editShift && (
              <p className="text-[12px] text-ink-3">
                {editShift.name} shift {editShift.start}–{editShift.end}, {editShift.graceMinutes} min grace.
                {editor.adding && editRow ? ' This day already has an entry: saving changes it.' : ''}
              </p>
            )}
            <Field label="Status">
              <Select className="field" value={form.status} onChange={e => setForm({ ...form, status: e.target.value as AttendanceStatus })}>
                {(Object.keys(STATUS) as AttendanceStatus[]).map(s => <option key={s} value={s}>{STATUS[s].label}</option>)}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="In time"><input type="time" className="field" disabled={!worked} value={worked ? form.inTime : ''} onChange={e => setForm({ ...form, inTime: e.target.value })} /></Field>
              <Field label="Out time"><input type="time" className="field" disabled={!worked} value={worked ? form.outTime : ''} onChange={e => setForm({ ...form, outTime: e.target.value })} /></Field>
            </div>
            {worked && form.inTime && (
              <Button type="button" size="sm" variant="outline" onClick={() => setForm({ ...form, status: statusFromTimes(editShift, form.inTime, form.outTime || undefined) })}>
                Set status from these times
              </Button>
            )}
            <Field label="Note (optional)"><input className="field" value={form.note} placeholder="e.g. Forgot to punch out" onChange={e => setForm({ ...form, note: e.target.value })} /></Field>
            {!!editRow?.punches?.length && (
              <div>
                <div className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-ink-3">Kiosk punches</div>
                {editRow.punches.map((p, i) => (
                  <div key={i} className="flex justify-between border-b border-line py-1.5 text-[13px] last:border-0">
                    <span>{new Date(p.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} · {p.kind}</span>
                    <span className="text-ink-3">
                      {p.source === 'FACE' ? `Face${p.distance != null ? ` · distance ${p.distance.toFixed(2)}` : ''}` : 'Manual'}
                      {p.place?.unitId != null && ` · ${unitName(p.place.unitId) ?? 'Unit'}`}
                      {p.place?.distanceM != null && ` · ${p.place.distanceM} m away${p.place.inside === false ? ' (outside)' : ''}`}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <p className="text-[12px] text-ink-3">
              Saving marks the entry as Manual{editRow?.editedAt ? `; last corrected ${fmtDate(editRow.editedAt)}` : ''}.
            </p>
          </div>
        )}
      </Drawer>

      <Confirm
        open={!!removing}
        title="Remove this entry?"
        message="The recorded punch for this day is deleted. The day then shows as leave, week off or absent, whichever applies."
        onCancel={() => setRemoving(null)}
        onConfirm={() => { if (removing) attendance.remove(removing.id); setRemoving(null); setEditor(null); toast.ok('Entry removed'); }}
      />
    </>
  );
};

export default AttendancePage;
