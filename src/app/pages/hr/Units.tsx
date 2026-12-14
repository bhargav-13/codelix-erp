import React, { useState } from 'react';
import { Download, ExternalLink, LocateFixed, MapPin, Pencil, Plus, Smartphone, Trash2 } from 'lucide-react';
import { employees, units, type GeoCheck, type Unit } from '../../data/hr';
import { currentPosition, distanceM, hasPoint } from '../../data/geo';
import { Badge, Button, Card, Confirm, DataTable, Drawer, Empty, Field, PageHeader, Select, toast } from '../../ui';

type Form = { name: string; address: string; lat: string; lng: string; radiusM: number; check: GeoCheck };
const blank = (): Form => ({ name: '', address: '', lat: '', lng: '', radiusM: 150, check: 'OFF' });
const toForm = (u: Unit): Form => ({
  name: u.name, address: u.address ?? '', lat: u.lat != null ? String(u.lat) : '', lng: u.lng != null ? String(u.lng) : '',
  radiusM: u.radiusM, check: u.check,
});

const CHECK_LABEL: Record<GeoCheck, string> = {
  OFF: 'No location check',
  RECORD: 'Note where each punch is taken',
  ENFORCE: 'Only allow punches at the unit',
};
const CHECK_HINT: Record<GeoCheck, string> = {
  OFF: 'Punches are taken anywhere. The device is never asked for its location.',
  RECORD: 'Punches are taken anywhere; the register marks the ones taken away from the unit.',
  ENFORCE: 'A punch taken outside the radius is refused, and so is one from a device with location turned off.',
};

/**
 * Units (sites) for attendance, each with an optional point on the map. The location check is a
 * per-unit choice and starts off, so attendance works exactly as before until someone turns it on.
 */
const Units: React.FC = () => {
  const list = units.use();
  const emps = employees.use();
  const [editing, setEditing] = useState<Unit | 'new' | null>(null);
  const [form, setForm] = useState<Form>(blank);
  const [deleting, setDeleting] = useState<Unit | null>(null);
  const [locating, setLocating] = useState(false);
  const [here, setHere] = useState<string>('');
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm(f => ({ ...f, [k]: v }));

  const open = (u: Unit | 'new') => { setEditing(u); setForm(u === 'new' ? blank() : toForm(u)); setHere(''); };

  const takeHere = async () => {
    setLocating(true);
    try {
      const p = await currentPosition(true);
      setForm(f => ({ ...f, lat: p.lat.toFixed(6), lng: p.lng.toFixed(6) }));
      setHere(`Taken from this device, accurate to about ${p.accuracyM} m.`);
    } catch (e) {
      toast.err(e instanceof Error ? e.message : 'The location is not available');
    } finally {
      setLocating(false);
    }
  };

  const lat = form.lat.trim() === '' ? null : Number(form.lat);
  const lng = form.lng.trim() === '' ? null : Number(form.lng);
  const pointOk = lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

  const save = () => {
    const name = form.name.trim();
    if (!name) { toast.err('Give the unit a name'); return; }
    if (list.some(u => u.name.toLowerCase() === name.toLowerCase() && (editing === 'new' || u.id !== (editing as Unit).id))) { toast.err('A unit with this name already exists'); return; }
    if ((lat != null || lng != null) && !pointOk) { toast.err('Enter both latitude and longitude, or leave both empty'); return; }
    if (form.check !== 'OFF' && !pointOk) { toast.err('Set the unit’s location first, or choose “No location check”'); return; }
    if (!(form.radiusM >= 30 && form.radiusM <= 5000)) { toast.err('The radius must be between 30 and 5000 metres'); return; }
    const row = { name, address: form.address.trim(), lat: pointOk ? lat : null, lng: pointOk ? lng : null, radiusM: Math.round(form.radiusM), check: form.check };
    if (editing === 'new') units.create(row); else if (editing) units.update(editing.id, row);
    toast.ok(editing === 'new' ? 'Unit added' : 'Unit saved');
    setEditing(null);
  };

  const remove = (u: Unit) => {
    for (const e of employees.all()) if (e.unitId === u.id) employees.update(e.id, { unitId: null });
    units.remove(u.id);
    toast.ok('Unit removed');
    setDeleting(null);
  };

  const checkHere = async (u: Unit) => {
    if (!hasPoint(u)) return;
    try {
      const p = await currentPosition(true);
      const d = Math.round(distanceM(p, u));
      toast.ok(`This device is ${d} m from ${u.name} (accurate to about ${p.accuracyM} m): ${d <= u.radiusM ? 'inside' : 'outside'} the ${u.radiusM} m radius`);
    } catch (e) {
      toast.err(e instanceof Error ? e.message : 'The location is not available');
    }
  };

  const appUrl = `${window.location.origin}/punch`;

  return (
    <>
      <PageHeader
        title="Units & locations"
        subtitle="The sites attendance is taken at. The location check is optional and set per unit."
        actions={<Button icon={<Plus size={16} />} onClick={() => open('new')}>Add unit</Button>}
      />

      <Card>
        {list.length ? (
          <DataTable
            rows={list}
            columns={[
              { key: 'n', header: 'Unit', sort: u => u.name, render: u => <><div className="font-medium">{u.name}</div>{u.address && <div className="text-[12px] text-ink-3">{u.address}</div>}</> },
              {
                key: 'l', header: 'Location', render: u => hasPoint(u)
                  ? <a className="inline-flex items-center gap-1 text-accent hover:underline" href={`https://www.google.com/maps?q=${u.lat},${u.lng}`} target="_blank" rel="noreferrer"><MapPin size={14} />{u.lat.toFixed(5)}, {u.lng.toFixed(5)} <ExternalLink size={12} /></a>
                  : <span className="text-ink-3">Not set</span>,
              },
              { key: 'r', header: 'Radius', render: u => hasPoint(u) ? `${u.radiusM} m` : '—' },
              { key: 'c', header: 'Location check', sort: u => u.check, render: u => <Badge tone={u.check === 'ENFORCE' ? 'green' : u.check === 'RECORD' ? 'blue' : 'gray'}>{u.check === 'ENFORCE' ? 'Punch at unit only' : u.check === 'RECORD' ? 'Noted' : 'Off'}</Badge> },
              { key: 'e', header: 'Employees', render: u => emps.filter(e => e.active && e.unitId === u.id).length },
              {
                key: 'a', header: '', align: 'right', sort: false, render: u => (
                  <div className="flex justify-end gap-1">
                    {hasPoint(u) && <Button size="sm" variant="ghost" icon={<LocateFixed size={14} />} title="How far is this device from the unit?" onClick={() => void checkHere(u)} />}
                    <Button size="sm" variant="ghost" icon={<Pencil size={14} />} title="Edit" onClick={() => open(u)} />
                    <Button size="sm" variant="ghost" icon={<Trash2 size={14} />} title="Remove" onClick={() => setDeleting(u)} />
                  </div>
                ),
              },
            ]}
          />
        ) : (
          <Empty
            title="No units yet"
            hint="Attendance works without units. Add one for each site if you want to see which unit a person punched at, or to allow punches only at the unit."
            action={<Button icon={<Plus size={16} />} onClick={() => open('new')}>Add unit</Button>}
          />
        )}
      </Card>

      <Card className="mt-4" title="Attendance app for the gate">
        <div className="flex flex-wrap items-start gap-4 px-5 pb-5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Smartphone size={22} /></span>
          <div className="min-w-0 flex-1 text-[13.5px] text-ink-2">
            <p>A separate app that only takes attendance: it opens straight on the face scan, and employees never sign in. Put a phone or tablet at each unit’s gate.</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>In <b>Users</b>, add a login with the role <b>Attendance</b>. That login can open nothing else.</li>
              <li>Install the app on the gate device and sign in once with that login.</li>
              <li>Adding a person or enrolling a face from the app asks for an Admin or Owner password every time.</li>
            </ol>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <a href="/codelix-attendance.apk" download className="inline-flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-[13.5px] font-medium text-accent-fg hover:brightness-110"><Download size={16} />Download Android app (APK)</a>
              <span>or open <a className="font-medium text-accent hover:underline" href={appUrl} target="_blank" rel="noreferrer">{appUrl}</a> on the device.</span>
            </div>
          </div>
        </div>
      </Card>

      <Drawer
        open={editing !== null}
        title={editing === 'new' ? 'Add unit' : 'Edit unit'}
        onClose={() => setEditing(null)}
        footer={<><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={save}>Save</Button></>}
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="Unit name" className="col-span-2"><input className="field" value={form.name} onChange={e => set('name', e.target.value)} placeholder="Unit 1 – Main plant" /></Field>
          <Field label="Address (optional)" className="col-span-2"><input className="field" value={form.address} onChange={e => set('address', e.target.value)} /></Field>
        </div>

        <div className="mt-6 rounded-xl border border-line p-4">
          <div className="mb-1 flex items-center gap-2 text-[13px] font-semibold"><MapPin size={15} />Location (optional)</div>
          <p className="mb-3 text-[12.5px] text-ink-3">Stand at the unit’s gate with this device and press the button, or type the coordinates from Google Maps.</p>
          <Button type="button" size="sm" variant="outline" icon={<LocateFixed size={14} />} loading={locating} onClick={() => void takeHere()}>Use this device’s location</Button>
          {here && <p className="mt-2 text-[12.5px] text-emerald-600">{here}</p>}
          <div className="mt-3 grid grid-cols-2 gap-4">
            <Field label="Latitude"><input className="field" inputMode="decimal" value={form.lat} onChange={e => set('lat', e.target.value)} placeholder="22.470200" /></Field>
            <Field label="Longitude"><input className="field" inputMode="decimal" value={form.lng} onChange={e => set('lng', e.target.value)} placeholder="70.057700" /></Field>
            <Field label="Radius (metres)"><input className="field" type="number" min={30} max={5000} value={form.radiusM} onChange={e => set('radiusM', Number(e.target.value))} /></Field>
            <Field label="Location check">
              <Select className="field" value={form.check} onChange={e => set('check', e.target.value as GeoCheck)}>
                {(Object.keys(CHECK_LABEL) as GeoCheck[]).map(k => <option key={k} value={k}>{CHECK_LABEL[k]}</option>)}
              </Select>
            </Field>
          </div>
          <p className="mt-3 text-[12.5px] text-ink-2">{CHECK_HINT[form.check]}</p>
          {pointOk && <a className="mt-2 inline-flex items-center gap-1 text-[12.5px] text-accent hover:underline" href={`https://www.google.com/maps?q=${lat},${lng}`} target="_blank" rel="noreferrer">See this point on the map <ExternalLink size={12} /></a>}
        </div>
      </Drawer>

      <Confirm
        open={deleting !== null}
        title="Remove this unit?"
        message={deleting ? `${deleting.name} is removed and its employees are no longer tied to a unit. Past attendance is kept.` : ''}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && remove(deleting)}
      />
    </>
  );
};

export default Units;
