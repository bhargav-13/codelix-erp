import React, { useMemo, useState } from 'react';
import { Pencil, Plus, ScanFace, Trash2 } from 'lucide-react';
import { DEPARTMENTS, employees, iso, removeEmployee, shifts, type Category, type Employee, units } from '../../data/hr';
import { FaceCapture, type FaceCaptureResult } from '../../components/FaceCapture';
import { FACE_DUPLICATE_THRESHOLD, FACE_MATCH_THRESHOLD, isDescriptor, nearestFace } from '../../../lib/faceApi';
import { Badge, Button, Card, Confirm, DataTable, Drawer, Field, PageHeader, SearchBox, Tabs, Select, fmtDate, inr, toast } from '../../ui';

const CATEGORY_LABEL: Record<Category, string> = { REGULAR: 'Regular', CONTRACTOR: 'Contractor', WORK_BASIS: 'Work basis' };

// The face is saved on its own (enrol / remove), never through the edit form.
type EmployeeForm = Omit<Employee, 'id' | 'faceDescriptor' | 'faceThumb' | 'faceEnrolledAt'>;

const initials = (name: string) => name.split(' ').map(s => s[0]).join('').slice(0, 2);

const toForm = (e: Employee): EmployeeForm => ({
  code: e.code, name: e.name, phone: e.phone, department: e.department, designation: e.designation, category: e.category,
  shiftId: e.shiftId, joinDate: e.joinDate, monthlySalary: e.monthlySalary, active: e.active, unitId: e.unitId ?? null,
});

const blank = (): EmployeeForm => ({
  code: `EMP${101 + employees.all().length}`,
  name: '', phone: '', department: DEPARTMENTS[0], designation: '', category: 'REGULAR',
  shiftId: 1, joinDate: iso(new Date()), monthlySalary: 15000, active: true, unitId: null,
});

const Employees: React.FC = () => {
  const list = employees.use();
  const shiftList = shifts.use();
  const unitList = units.use();
  const [search, setSearch] = useState('');
  const [dept, setDept] = useState('all');
  const [status, setStatus] = useState('active');
  const [editing, setEditing] = useState<Employee | 'new' | null>(null);
  const [form, setForm] = useState<EmployeeForm>(blank);
  const [deleting, setDeleting] = useState<Employee | null>(null);
  const [enrolling, setEnrolling] = useState<Employee | null>(null);
  const [removingFace, setRemovingFace] = useState<Employee | null>(null);

  const rows = useMemo(() => list.filter(e =>
    (status === 'all' || (status === 'active') === e.active) &&
    (dept === 'all' || e.department === dept) &&
    `${e.name} ${e.code} ${e.designation}`.toLowerCase().includes(search.toLowerCase()),
  ), [list, search, dept, status]);

  const payroll = list.filter(e => e.active).reduce((s, e) => s + e.monthlySalary, 0);
  const enrolled = list.filter(e => e.active && isDescriptor(e.faceDescriptor)).length;
  // The record as it is now (the drawer keeps the row it was opened with).
  const current = editing && editing !== 'new' ? list.find(e => e.id === editing.id) ?? null : null;

  const open = (e: Employee | 'new') => {
    setEditing(e);
    if (e === 'new') setForm(blank());
    else setForm(toForm(e));
  };

  /** Save a captured face on the employee being enrolled; refuses a face that already belongs to someone else. */
  const saveFace = (r: FaceCaptureResult): string | void => {
    if (!enrolling) return;
    const others = employees.all().filter(e => e.id !== enrolling.id && isDescriptor(e.faceDescriptor));
    const near = nearestFace(r.descriptor, others.map(e => ({ id: e.id, descriptor: e.faceDescriptor as number[] })));
    const twin = near ? others.find(e => e.id === near.id) : undefined;
    if (near && twin && near.distance <= FACE_DUPLICATE_THRESHOLD) {
      return `This face is already enrolled for ${twin.name} (${twin.code}). Remove it there first if that is wrong.`;
    }
    employees.update(enrolling.id, { faceDescriptor: r.descriptor, faceThumb: r.thumb, faceEnrolledAt: new Date().toISOString() });
    toast.ok(near && twin && near.distance <= FACE_MATCH_THRESHOLD
      ? `Face enrolled for ${enrolling.name}. It looks similar to ${twin.name}: when the kiosk cannot tell them apart it asks for a manual punch.`
      : `Face enrolled for ${enrolling.name}`);
    setEnrolling(null);
  };

  const save = () => {
    if (!form.name.trim()) { toast.err('Name is required'); return; }
    if (editing === 'new') {
      const created = employees.create({ ...form, faceDescriptor: null, faceThumb: null, faceEnrolledAt: null });
      toast.ok('Employee added. Enrol the face next.');
      setEditing(created);
      return;
    }
    if (editing) employees.update(editing.id, form);
    toast.ok('Employee updated');
    setEditing(null);
  };

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm(f => ({ ...f, [k]: v }));

  return (
    <>
      <PageHeader
        title="Employees"
        subtitle={`${list.filter(e => e.active).length} active · ${enrolled} with face enrolled · ${inr(payroll)} monthly salary`}
        actions={<Button icon={<Plus size={16} />} onClick={() => open('new')}>Add employee</Button>}
      />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <SearchBox value={search} onChange={setSearch} placeholder="Search name or code" />
          <Select className="field max-w-[180px]" value={dept} onChange={e => setDept(e.target.value)}>
            <option value="all">All departments</option>
            {DEPARTMENTS.map(d => <option key={d}>{d}</option>)}
          </Select>
          <div className="ml-auto">
            <Tabs value={status} onChange={setStatus} tabs={[{ id: 'active', label: 'Active' }, { id: 'inactive', label: 'Left' }, { id: 'all', label: 'All' }]} />
          </div>
        </div>
        <DataTable
          rows={rows}
          onRowClick={open}
          columns={[
            {
              key: 'n', header: 'Employee', sort: e => e.name, render: e => (
                <div className="flex items-center gap-3">
                  {e.faceThumb
                    ? <img src={e.faceThumb} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
                    : <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-soft text-[12px] font-semibold text-accent">{initials(e.name)}</span>}
                  <div>
                    <div className="font-medium">{e.name}</div>
                    <div className="text-[12px] text-ink-3">{e.code} · {e.phone}</div>
                  </div>
                </div>
              ),
            },
            { key: 'd', header: 'Department', render: e => <><div>{e.department}</div><div className="text-[12px] text-ink-3">{e.designation}</div></> },
            { key: 'c', header: 'Type', render: e => <Badge tone={e.category === 'REGULAR' ? 'accent' : 'gray'}>{CATEGORY_LABEL[e.category]}</Badge> },
            { key: 's', header: 'Shift', render: e => shiftList.find(s => s.id === e.shiftId)?.name ?? '—' },
            {
              key: 'f', header: 'Face', sort: e => (isDescriptor(e.faceDescriptor) ? 1 : 0),
              render: e => isDescriptor(e.faceDescriptor) ? <Badge tone="green">Enrolled</Badge> : <Badge>Not enrolled</Badge>,
            },
            { key: 'j', header: 'Joined', render: e => fmtDate(e.joinDate) },
            { key: 'p', header: 'Salary', align: 'right', render: e => inr(e.monthlySalary) },
            {
              key: 'a', header: '', align: 'right', render: e => (
                <div className="flex justify-end gap-1" onClick={ev => ev.stopPropagation()}>
                  <Button size="sm" variant="ghost" icon={<ScanFace size={14} />} title={isDescriptor(e.faceDescriptor) ? 'Re-enrol face' : 'Enrol face'} onClick={() => setEnrolling(e)} />
                  <Button size="sm" variant="ghost" icon={<Pencil size={14} />} onClick={() => open(e)} />
                  <Button size="sm" variant="ghost" icon={<Trash2 size={14} />} onClick={() => setDeleting(e)} />
                </div>
              ),
            },
          ]}
        />
      </Card>

      <Drawer
        open={editing !== null}
        title={editing === 'new' ? 'Add employee' : 'Edit employee'}
        onClose={() => setEditing(null)}
        footer={<><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={save}>Save</Button></>}
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="Full name" className="col-span-2"><input className="field" value={form.name} onChange={e => set('name', e.target.value)} /></Field>
          <Field label="Employee code"><input className="field" value={form.code} onChange={e => set('code', e.target.value)} /></Field>
          <Field label="Mobile"><input className="field" value={form.phone} onChange={e => set('phone', e.target.value)} /></Field>
          <Field label="Department">
            <Select className="field" value={form.department} onChange={e => set('department', e.target.value)}>
              {DEPARTMENTS.map(d => <option key={d}>{d}</option>)}
            </Select>
          </Field>
          <Field label="Designation"><input className="field" value={form.designation} onChange={e => set('designation', e.target.value)} /></Field>
          <Field label="Type">
            <Select className="field" value={form.category} onChange={e => set('category', e.target.value as Category)}>
              {Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field label="Shift">
            <Select className="field" value={form.shiftId} onChange={e => set('shiftId', Number(e.target.value))}>
              {shiftList.map(s => <option key={s.id} value={s.id}>{s.name} ({s.start}–{s.end})</option>)}
            </Select>
          </Field>
          {unitList.length > 0 && (
            <Field label="Unit" className="col-span-2">
              <Select className="field" value={form.unitId ?? ''} onChange={e => set('unitId', Number(e.target.value) || null)}>
                <option value="">Any unit</option>
                {unitList.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </Select>
            </Field>
          )}
          <Field label="Joining date"><input className="field" type="date" value={form.joinDate} onChange={e => set('joinDate', e.target.value)} /></Field>
          <Field label="Monthly salary (₹)"><input className="field" type="number" value={form.monthlySalary} onChange={e => set('monthlySalary', Number(e.target.value))} /></Field>
          <label className="col-span-2 flex items-center gap-2">
            <input type="checkbox" checked={form.active} onChange={e => set('active', e.target.checked)} /> Currently working
          </label>
        </div>

        <div className="mt-6 rounded-xl border border-line p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[13px] font-semibold">Face for attendance</span>
            {current && (isDescriptor(current.faceDescriptor) ? <Badge tone="green">Enrolled</Badge> : <Badge>Not enrolled</Badge>)}
          </div>
          {!current ? (
            <p className="text-[13px] text-ink-3">Save the employee first, then enrol the face here.</p>
          ) : isDescriptor(current.faceDescriptor) ? (
            <div className="flex items-center gap-3">
              {current.faceThumb
                ? <img src={current.faceThumb} alt={`Enrolled face of ${current.name}`} className="h-16 w-16 rounded-lg object-cover" />
                : <span className="grid h-16 w-16 place-items-center rounded-lg bg-muted text-ink-3"><ScanFace size={24} /></span>}
              <div className="min-w-0 flex-1 text-[13px] text-ink-2">
                Enrolled {current.faceEnrolledAt ? fmtDate(current.faceEnrolledAt) : ''}. The kiosk recognises this face.
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="outline" icon={<ScanFace size={14} />} onClick={() => setEnrolling(current)}>Re-enrol</Button>
                  <Button type="button" size="sm" variant="ghost" icon={<Trash2 size={14} />} onClick={() => setRemovingFace(current)}>Remove face</Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] text-ink-3">No face yet. Until one is enrolled the kiosk cannot recognise this person.</p>
              <Button type="button" size="sm" icon={<ScanFace size={14} />} onClick={() => setEnrolling(current)}>Enrol face</Button>
            </div>
          )}
        </div>
      </Drawer>

      <FaceCapture
        open={!!enrolling}
        title={enrolling ? `Enrol face · ${enrolling.name}` : 'Enrol face'}
        subtitle="Uses this device's camera. The face is stored as a faceprint (128 numbers) and a small photo."
        onCapture={saveFace}
        onClose={() => setEnrolling(null)}
      />

      <Confirm
        open={!!removingFace}
        title="Remove enrolled face?"
        message={`${removingFace?.name} will no longer be recognised at the kiosk until a face is enrolled again.`}
        onCancel={() => setRemovingFace(null)}
        onConfirm={() => {
          if (removingFace) employees.update(removingFace.id, { faceDescriptor: null, faceThumb: null, faceEnrolledAt: null });
          setRemovingFace(null);
          toast.ok('Face removed');
        }}
      />

      <Confirm
        open={!!deleting}
        title="Delete employee?"
        message={`${deleting?.name} will be removed from the employee list, with the enrolled face, attendance entries and leave requests. To keep someone who has left, untick "Currently working" instead.`}
        onCancel={() => setDeleting(null)}
        onConfirm={() => { if (deleting) removeEmployee(deleting.id); setDeleting(null); toast.ok('Employee deleted'); }}
      />
    </>
  );
};

export default Employees;
