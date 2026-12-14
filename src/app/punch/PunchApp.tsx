import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import {
  AlertTriangle, ArrowLeft, CheckCircle2, Clock, Hand, Lock, LogOut, MapPin, Plus, RefreshCw, ScanFace, Search, Settings2, UserPlus,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { canManage, rolesOf } from '../../lib/auth';
import { isDescriptor } from '../../lib/faceApi';
import StoreGate from '../StoreGate';
import { BrandLoader, CodelixLogo, CodelixMark } from '../brand';
import { FaceCapture, useFaceCamera, type FaceCaptureResult } from '../components/FaceCapture';
import { refreshCollection } from '../data/demoStore';
import { checkPlace, currentPosition, deviceUnit, hasPoint } from '../data/geo';
import { DEPARTMENTS, attendance, employees, iso, punch, shifts, units, type Employee, type PunchResult } from '../data/hr';
import { faceOwner, nextEmployeeCode, recogniseFace } from '../pages/hr/recognise';
import { Badge, Button, Field, Select, Toaster, cx, toast } from '../ui';

/** Everything the attendance login may read; the server refuses it the rest of the ERP. */
const ONLY = ['hr.employees', 'hr.shifts', 'hr.units', 'hr.attendance'];
const API = String(import.meta.env.VITE_API_BASE_URL ?? '').trim() || 'http://localhost:8080';
const SCAN_MS = 2000;
const RESULT_MS = 6000;
/** The manage screen locks itself after this long without a touch. */
const MANAGE_IDLE_MS = 3 * 60_000;
const ADMIN_EMAIL_KEY = 'hr.device.adminEmail';

type Outcome =
  | { kind: 'punched'; employee: Employee; punch: 'IN' | 'OUT'; time: string; note?: string }
  | { kind: 'cooldown'; employee: Employee; last: 'IN' | 'OUT'; time: string }
  | { kind: 'problem'; title: string; hint: string };

const initials = (name: string) => name.split(' ').map(s => s[0]).join('').slice(0, 2).toUpperCase();
const reason = (e: unknown, fallback: string) => {
  const r = e as { response?: { status?: number; data?: { message?: string } }; message?: string };
  if (!r?.response) return 'The server did not respond. Check the internet connection.';
  if (r.response.status === 401) return 'Wrong e-mail or password.';
  return r.response.data?.message || fallback;
};

/* ------------------------------ Device chrome ------------------------------ */

/** Things a gate device wants: an installable manifest, a screen that stays on, a dark status bar. */
function useDeviceChrome() {
  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = '/punch.webmanifest';
    document.head.appendChild(link);
    const title = document.title;
    document.title = 'Codelix Attendance';
    if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
      navigator.serviceWorker.register('/punch-sw.js', { scope: '/punch' }).catch(() => { /* install stays optional */ });
    }
    type Sentinel = { release: () => Promise<void> };
    let lock: Sentinel | null = null;
    const keepAwake = async () => {
      try {
        const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Sentinel> } }).wakeLock;
        if (wl && document.visibilityState === 'visible') lock = await wl.request('screen');
      } catch { /* not supported or refused: the device's own display setting applies */ }
    };
    void keepAwake();
    document.addEventListener('visibilitychange', keepAwake);
    return () => {
      document.removeEventListener('visibilitychange', keepAwake);
      void lock?.release().catch(() => {});
      link.remove();
      document.title = title;
    };
  }, []);
}

const Shell: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <div className={cx('app-root punch-root flex min-h-[100dvh] flex-col', className)}>{children}<Toaster /></div>
);

/* --------------------------------- Set-up ---------------------------------- */

/** Shown once per device: sign in with the attendance login, after which the app opens on the scan. */
const DeviceSetup: React.FC = () => {
  const { signIn } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { await signIn({ username: username.trim(), password }); }
    catch (err) { setError(reason(err, 'Could not sign in. Check the details and try again.')); }
    finally { setBusy(false); }
  };
  return (
    <Shell className="login-art items-center justify-center px-5 text-white">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl bg-white p-6 text-ink shadow-2xl">
        <CodelixLogo className="h-12 text-ink" />
        <h1 className="mt-5 text-[21px] font-semibold tracking-tight">Set up this attendance device</h1>
        <p className="mt-1 text-[13.5px] text-ink-2">Sign in once with the attendance login. After that the app opens straight on the face scan, and employees never sign in.</p>
        <div className="mt-5 space-y-4">
          <Field label="Attendance login"><input className="field" value={username} onChange={e => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} inputMode="email" /></Field>
          <Field label="Password"><input className="field" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" /></Field>
          {error && <div className="rounded-lg bg-red-500/10 px-3 py-2 text-[13px] text-red-600">{error}</div>}
          <Button type="submit" loading={busy} className="w-full" disabled={!username.trim() || !password}>Set up device</Button>
        </div>
        <p className="mt-5 text-center text-[12px] text-ink-3">The login is made in the ERP: Users → Add user → role “Attendance”.</p>
      </form>
    </Shell>
  );
};

/* ------------------------------ Admin password ----------------------------- */

interface Admin { token: string; email: string }

/** Asked every time someone opens Manage. The admin's sign-in lives only in memory and is dropped on lock. */
const AdminGate: React.FC<{ onCancel: () => void; onOpen: (a: Admin) => void }> = ({ onCancel, onOpen }) => {
  const [email, setEmail] = useState(() => { try { return localStorage.getItem(ADMIN_EMAIL_KEY) ?? ''; } catch { return ''; } });
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const { data } = await axios.post<{ accessToken?: string }>(`${API}/api/v1/auth/signin`, { username: email.trim(), password }, { timeout: 20_000 });
      const token = data?.accessToken ?? '';
      if (!canManage(rolesOf(token))) { setError('This login cannot manage employees. Use an Admin or Owner login.'); return; }
      try { localStorage.setItem(ADMIN_EMAIL_KEY, email.trim()); } catch { /* private mode */ }
      onOpen({ token, email: email.trim() });
    } catch (err) {
      setError(reason(err, 'Could not sign in.'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/60 p-5 fade-in">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl bg-surface p-5 shadow-2xl">
        <div className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent-soft text-accent"><Lock size={20} /></span>
          <div>
            <h2 className="text-[17px] font-semibold leading-tight">Admin sign-in</h2>
            <p className="text-[12.5px] text-ink-3">Needed each time to add people or enrol faces.</p>
          </div>
        </div>
        <div className="mt-4 space-y-3">
          <Field label="Admin or Owner e-mail"><input className="field" value={email} onChange={e => setEmail(e.target.value)} autoCapitalize="none" spellCheck={false} inputMode="email" autoComplete="off" /></Field>
          <Field label="Password"><input className="field" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="off" autoFocus={!!email} /></Field>
          {error && <div className="rounded-lg bg-red-500/10 px-3 py-2 text-[13px] text-red-600">{error}</div>}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
          <Button type="submit" loading={busy} disabled={!email.trim() || !password}>Open</Button>
        </div>
      </form>
    </div>
  );
};

/* --------------------------------- Manage ---------------------------------- */

const blankPerson = () => ({ name: '', code: nextEmployeeCode(), phone: '', department: DEPARTMENTS[0], shiftId: shifts.all()[0]?.id ?? 1, unitId: deviceUnit.get() });

const Manage: React.FC<{ admin: Admin; unitId: number | null; setUnitId: (id: number | null) => void; onLock: () => void; onSignOutDevice: () => void }> = ({
  admin, unitId, setUnitId, onLock, onSignOutDevice,
}) => {
  const emps = employees.use();
  const unitList = units.use();
  const shiftList = shifts.use();
  const [tab, setTab] = useState<'people' | 'add' | 'manual' | 'device'>('people');
  const [q, setQ] = useState('');
  const [enrolling, setEnrolling] = useState<Employee | null>(null);
  const [form, setForm] = useState(blankPerson);
  const [saving, setSaving] = useState(false);
  const [manualId, setManualId] = useState('');

  // Lock again after a while without a touch, so a forgotten device is not left open.
  const lockRef = useRef(onLock);
  useEffect(() => { lockRef.current = onLock; });
  useEffect(() => {
    let t = window.setTimeout(() => lockRef.current(), MANAGE_IDLE_MS);
    const bump = () => { window.clearTimeout(t); t = window.setTimeout(() => lockRef.current(), MANAGE_IDLE_MS); };
    window.addEventListener('pointerdown', bump, true);
    window.addEventListener('keydown', bump, true);
    return () => { window.clearTimeout(t); window.removeEventListener('pointerdown', bump, true); window.removeEventListener('keydown', bump, true); };
  }, []);

  /** Employee changes go out under the admin's own sign-in: the device's attendance login may not write them. */
  const saveEmployee = useCallback(async (row: Employee) => {
    await axios.post(`${API}/api/v1/store/hr.employees/changes`, { upsert: [row], remove: [] }, { headers: { Authorization: `Bearer ${admin.token}` }, timeout: 30_000 });
    await refreshCollection('hr.employees');
  }, [admin.token]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return emps.filter(e => e.active && (!s || `${e.name} ${e.code} ${e.department}`.toLowerCase().includes(s)))
      .sort((a, b) => Number(isDescriptor(a.faceDescriptor)) - Number(isDescriptor(b.faceDescriptor)) || a.name.localeCompare(b.name));
  }, [emps, q]);
  const enrolled = emps.filter(e => e.active && isDescriptor(e.faceDescriptor)).length;

  const saveFace = (r: FaceCaptureResult): string | void => {
    const who = enrolling;
    if (!who) return;
    const twin = faceOwner(r.descriptor, who.id);
    if (twin) return `This face is already enrolled for ${twin.name} (${twin.code}).`;
    setEnrolling(null);
    const row = { ...(employees.get(who.id) ?? who), faceDescriptor: r.descriptor, faceThumb: r.thumb, faceEnrolledAt: new Date().toISOString() };
    saveEmployee(row).then(
      () => toast.ok(`Face enrolled for ${who.name}`),
      e => toast.err(`Face not saved: ${reason(e, 'the server refused it')}`),
    );
  };

  const addPerson = async () => {
    const name = form.name.trim();
    const code = form.code.trim();
    if (!name) { toast.err('Enter the full name'); return; }
    if (!code) { toast.err('Enter the employee code'); return; }
    setSaving(true);
    try {
      await refreshCollection('hr.employees'); // so the id and the code are checked against today's list
      const all = employees.all();
      if (all.some(e => e.code.toLowerCase() === code.toLowerCase())) { toast.err(`Code ${code} is already in use`); return; }
      const row: Employee = {
        id: all.reduce((m, e) => Math.max(m, e.id), 0) + 1, code, name, phone: form.phone.trim(), department: form.department, designation: '',
        category: 'REGULAR', shiftId: form.shiftId, joinDate: iso(new Date()), monthlySalary: 0, active: true,
        faceDescriptor: null, faceThumb: null, faceEnrolledAt: null, unitId: form.unitId ?? null,
      };
      await saveEmployee(row);
      toast.ok(`${name} added. Now enrol the face.`);
      setForm(blankPerson());
      setTab('people');
      setQ(code);
      setEnrolling(employees.get(row.id) ?? row);
    } catch (e) {
      toast.err(`Not saved: ${reason(e, 'the server refused it')}`);
    } finally {
      setSaving(false);
    }
  };

  const manualPunch = async () => {
    const e = emps.find(x => x.id === Number(manualId));
    if (!e) return;
    const where = await checkPlace(e, unitId);
    if (!where.ok) { toast.err(`${where.title}. ${where.hint}`); return; }
    const r = punch(e.id, 'MANUAL', { place: where.place });
    if (r.kind === 'COOLDOWN') toast.err(`${e.name} already punched ${r.last} at ${r.time}`);
    else toast.ok(`${e.name} · Punch ${r.kind} at ${r.time} (manual)`);
    setManualId('');
  };

  const tabs: { id: typeof tab; label: string; icon: React.ReactNode }[] = [
    { id: 'people', label: 'Faces', icon: <ScanFace size={16} /> },
    { id: 'add', label: 'Add person', icon: <UserPlus size={16} /> },
    { id: 'manual', label: 'Manual punch', icon: <Hand size={16} /> },
    { id: 'device', label: 'Device', icon: <Settings2 size={16} /> },
  ];

  return (
    <Shell className="bg-bg">
      <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-3">
        <button onClick={onLock} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-muted" aria-label="Back to the scan"><ArrowLeft size={20} /></button>
        <div className="min-w-0 flex-1">
          <div className="text-[16px] font-semibold leading-tight">Manage</div>
          <div className="truncate text-[12px] text-ink-3">Signed in as {admin.email} · locks when you leave</div>
        </div>
        <Button size="sm" variant="outline" icon={<Lock size={14} />} onClick={onLock}>Lock</Button>
      </header>
      <nav className="flex gap-1 overflow-x-auto border-b border-line bg-surface px-3 py-2">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={cx('flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[13.5px] font-medium', tab === t.id ? 'bg-accent text-accent-fg' : 'text-ink-2 hover:bg-muted')}>
            {t.icon}{t.label}
          </button>
        ))}
      </nav>

      <main className="mx-auto w-full max-w-2xl flex-1 p-4">
        {tab === 'people' && (
          <>
            <div className="mb-3 flex items-center gap-2">
              <label className="relative flex-1">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
                <input className="field !pl-9" value={q} onChange={e => setQ(e.target.value)} placeholder="Search name or code" />
              </label>
              <Button icon={<Plus size={16} />} onClick={() => setTab('add')}>Add</Button>
            </div>
            <p className="mb-2 text-[12.5px] text-ink-3">{enrolled} of {emps.filter(e => e.active).length} people have a face enrolled.</p>
            <div className="overflow-hidden rounded-xl border border-line bg-surface">
              {list.map(e => {
                const has = isDescriptor(e.faceDescriptor);
                return (
                  <div key={e.id} className="flex items-center gap-3 border-b border-line px-3 py-2.5 last:border-0">
                    {e.faceThumb
                      ? <img src={e.faceThumb} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
                      : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted text-[12px] font-semibold text-ink-2">{initials(e.name)}</span>}
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{e.name}</div>
                      <div className="truncate text-[12px] text-ink-3">{e.code} · {e.department}{e.unitId && unitList.find(u => u.id === e.unitId) ? ` · ${unitList.find(u => u.id === e.unitId)!.name}` : ''}</div>
                    </div>
                    {has && <Badge tone="green">Enrolled</Badge>}
                    <Button size="sm" variant={has ? 'outline' : 'primary'} icon={<ScanFace size={14} />} onClick={() => setEnrolling(e)}>{has ? 'Again' : 'Enrol'}</Button>
                  </div>
                );
              })}
              {!list.length && <div className="px-4 py-10 text-center text-ink-3">Nobody matches. Add the person first.</div>}
            </div>
          </>
        )}

        {tab === 'add' && (
          <div className="rounded-xl border border-line bg-surface p-4">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Full name" className="col-span-2"><input className="field" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} autoFocus /></Field>
              <Field label="Employee code"><input className="field" value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} /></Field>
              <Field label="Mobile"><input className="field" inputMode="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></Field>
              <Field label="Department">
                <Select className="field" value={form.department} onChange={e => setForm({ ...form, department: e.target.value })}>
                  {DEPARTMENTS.map(d => <option key={d}>{d}</option>)}
                </Select>
              </Field>
              <Field label="Shift">
                <Select className="field" value={form.shiftId} onChange={e => setForm({ ...form, shiftId: Number(e.target.value) })}>
                  {shiftList.map(s => <option key={s.id} value={s.id}>{s.name} ({s.start}–{s.end})</option>)}
                </Select>
              </Field>
              {unitList.length > 0 && (
                <Field label="Unit" className="col-span-2">
                  <Select className="field" value={form.unitId ?? ''} onChange={e => setForm({ ...form, unitId: Number(e.target.value) || null })}>
                    <option value="">Any unit</option>
                    {unitList.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </Select>
                </Field>
              )}
            </div>
            <p className="mt-3 text-[12.5px] text-ink-3">Salary, designation and the other details are filled in the ERP, under Employees.</p>
            <Button className="mt-4 w-full" loading={saving} icon={<UserPlus size={16} />} onClick={() => void addPerson()}>Save and enrol face</Button>
          </div>
        )}

        {tab === 'manual' && (
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="mb-3 text-[13.5px] text-ink-2">For someone the camera does not recognise. It is saved as a manual punch, so the register shows it was not a face match.</p>
            <Select className="field" value={manualId} onChange={e => setManualId(e.target.value)} placeholder="Pick the employee">
              {emps.filter(e => e.active).map(e => <option key={e.id} value={e.id} data-hint={`${e.code} · ${e.department}`}>{e.name}</option>)}
            </Select>
            <Button className="mt-3 w-full" variant="outline" icon={<Hand size={16} />} disabled={!manualId} onClick={() => void manualPunch()}>Punch manually</Button>
          </div>
        )}

        {tab === 'device' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-line bg-surface p-4">
              <div className="mb-1 flex items-center gap-2 text-[14px] font-semibold"><MapPin size={16} />This device is at</div>
              {unitList.length ? (
                <>
                  <Select className="field" value={unitId ?? ''} onChange={e => setUnitId(Number(e.target.value) || null)}>
                    <option value="">No unit</option>
                    {unitList.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </Select>
                  <p className="mt-2 text-[12.5px] text-ink-3">Punches taken here are marked with this unit. A person assigned to another unit is checked against their own unit.</p>
                </>
              ) : (
                <p className="text-[13px] text-ink-3">No units are set up. Add them in the ERP under People → Units & locations if you want punches tied to a unit or a location.</p>
              )}
            </div>
            <div className="rounded-xl border border-line bg-surface p-4">
              <div className="text-[14px] font-semibold">Sign this device out</div>
              <p className="mt-1 text-[12.5px] text-ink-3">The app then asks for the attendance login again before anyone can punch.</p>
              <Button className="mt-3" variant="outline" icon={<LogOut size={16} />} onClick={onSignOutDevice}>Sign out device</Button>
            </div>
          </div>
        )}
      </main>

      <FaceCapture
        open={enrolling !== null}
        title={enrolling ? `Enrol face: ${enrolling.name}` : ''}
        subtitle="Look straight at the camera in good light. Three pictures are taken."
        onCapture={saveFace}
        onClose={() => setEnrolling(null)}
      />
    </Shell>
  );
};

/* ---------------------------------- Scan ----------------------------------- */

const Scan: React.FC<{ unitId: number | null; onManage: () => void }> = ({ unitId, onManage }) => {
  const emps = employees.use();
  const att = attendance.use();
  const unitList = units.use();
  const { videoRef, phase, error, retry } = useFaceCamera(true);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [now, setNow] = useState(new Date());
  const busy = useRef(false);
  const lastSeen = useRef<number | null>(null);
  const misses = useRef(0);
  const unit = unitList.find(u => u.id === unitId);

  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (!outcome) return;
    const t = setTimeout(() => setOutcome(null), RESULT_MS);
    return () => clearTimeout(t);
  }, [outcome]);
  // Ask for the location once up front where a unit checks it, so the first punch is not held up by the prompt.
  useEffect(() => {
    if (unitList.some(u => u.check !== 'OFF' && hasPoint(u))) void currentPosition().catch(() => {});
  }, [unitList]);

  const scan = async (byHand: boolean) => {
    if (busy.current || phase !== 'ready') return;
    busy.current = true;
    try {
      const seen = await recogniseFace(videoRef.current);
      if (seen.kind === 'notReady') return;
      if (seen.kind === 'empty') {
        if (++misses.current >= 2) lastSeen.current = null;
        if (byHand) setOutcome({ kind: 'problem', title: 'No face found', hint: 'Stand in front of the camera in good light.' });
        return;
      }
      misses.current = 0;
      if (seen.kind === 'problem') { lastSeen.current = null; setOutcome({ kind: 'problem', title: seen.title, hint: seen.hint }); return; }
      const who = seen.employee;
      // The same person still standing there is not punched again until they step away.
      if (!byHand && lastSeen.current === who.id) return;
      lastSeen.current = who.id;
      const where = await checkPlace(who, unitId);
      if (!where.ok) { setOutcome({ kind: 'problem', title: where.title, hint: where.hint }); return; }
      const r: PunchResult = punch(who.id, 'FACE', { distance: seen.distance, place: where.place });
      if (r.kind === 'COOLDOWN') setOutcome({ kind: 'cooldown', employee: who, last: r.last, time: r.time });
      else setOutcome({ kind: 'punched', employee: who, punch: r.kind, time: r.time, note: where.note });
    } catch (e) {
      setOutcome({ kind: 'problem', title: 'The face check failed', hint: e instanceof Error && e.message ? e.message : 'Please try again.' });
    } finally {
      busy.current = false;
    }
  };
  const scanRef = useRef(scan);
  useEffect(() => { scanRef.current = scan; });
  useEffect(() => {
    if (phase !== 'ready') return;
    const t = setInterval(() => { if (!document.hidden) void scanRef.current(false); }, SCAN_MS);
    return () => clearInterval(t);
  }, [phase]);

  const today = iso(now);
  const todays = att.filter(a => a.date === today && a.inTime)
    .sort((a, b) => (b.outTime || b.inTime || '').localeCompare(a.outTime || a.inTime || ''));
  const enrolled = emps.filter(e => e.active && isDescriptor(e.faceDescriptor)).length;

  const idle = phase === 'starting' ? 'Starting the camera…'
    : phase === 'models' ? 'Getting face recognition ready…'
    : !enrolled ? 'No faces are enrolled yet. Open Manage to enrol.'
    : 'Look at the camera';

  return (
    <Shell className="bg-gray-950 text-white">
      <div className="relative flex-1 overflow-hidden">
        <video ref={videoRef} autoPlay muted playsInline className={cx('absolute inset-0 h-full w-full -scale-x-100 object-cover', phase === 'error' && 'hidden')} />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/80" />

        <header className="absolute inset-x-0 top-0 z-10 flex items-start gap-3 p-4 [text-shadow:0_1px_4px_rgba(0,0,0,.7)]">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white"><CodelixMark className="h-6 w-auto" /></span>
          <div className="min-w-0 flex-1">
            <div className="text-[30px] font-semibold leading-none tabular-nums">{now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</div>
            <div className="mt-1 truncate text-[13px] opacity-85">
              {now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}{unit ? ` · ${unit.name}` : ''}
            </div>
          </div>
          <button onClick={onManage} className="flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-2 text-[13px] font-medium backdrop-blur hover:bg-black/60">
            <Lock size={14} />Manage
          </button>
        </header>

        <div className="absolute inset-0 grid place-items-center">
          <div className={cx('relative h-[min(62vw,300px)] w-[min(62vw,300px)] rounded-[2.5rem] border-[3px] transition-colors',
            outcome?.kind === 'punched' ? 'border-emerald-400' : outcome ? 'border-amber-400' : 'border-white/40')}>
            {phase === 'ready' && !outcome && <div className="absolute inset-x-4 top-4 h-0.5 animate-[scan_1.6s_ease-in-out_infinite] bg-white/80 shadow-[0_0_12px_2px_rgba(255,255,255,.6)]" />}
            {phase === 'error' && <ScanFace size={72} className="absolute inset-0 m-auto opacity-40" />}
          </div>
        </div>

        <div role="status" aria-live="polite" className="absolute inset-x-0 bottom-0 z-10 p-4">
          {phase === 'error' ? (
            <div className="rounded-2xl bg-black/70 p-4 text-center backdrop-blur">
              <div className="flex items-center justify-center gap-2 text-[16px] font-medium"><AlertTriangle size={18} className="text-amber-400" />Camera not available</div>
              <div className="mt-1 text-[13px] opacity-85">{error}</div>
              <button onClick={retry} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-white/15 px-3 py-1.5 text-[13px] font-medium hover:bg-white/25"><RefreshCw size={14} />Try again</button>
            </div>
          ) : outcome?.kind === 'punched' ? (
            <div className="pop-in flex items-center gap-3 rounded-2xl bg-emerald-600 p-4 shadow-2xl">
              {outcome.employee.faceThumb
                ? <img src={outcome.employee.faceThumb} alt="" className="h-14 w-14 shrink-0 rounded-full border-2 border-white object-cover" />
                : <CheckCircle2 size={40} className="shrink-0" />}
              <div className="min-w-0">
                <div className="truncate text-[20px] font-semibold leading-tight">{outcome.employee.name}</div>
                <div className="text-[15px]">Punch <b>{outcome.punch}</b> at {outcome.time}</div>
                {outcome.note && <div className="mt-0.5 flex items-center gap-1 text-[12.5px] opacity-90"><MapPin size={12} />{outcome.note}</div>}
              </div>
            </div>
          ) : outcome?.kind === 'cooldown' ? (
            <div className="pop-in flex items-center gap-3 rounded-2xl bg-black/75 p-4 backdrop-blur">
              <Clock size={30} className="shrink-0 text-amber-400" />
              <div><div className="text-[17px] font-semibold">{outcome.employee.name}</div><div className="text-[13.5px] opacity-90">Already punched {outcome.last} at {outcome.time}. Nothing new was recorded.</div></div>
            </div>
          ) : outcome?.kind === 'problem' ? (
            <div className="pop-in flex items-start gap-3 rounded-2xl bg-black/75 p-4 backdrop-blur">
              <AlertTriangle size={26} className="mt-0.5 shrink-0 text-amber-400" />
              <div><div className="text-[16px] font-semibold">{outcome.title}</div><div className="text-[13px] opacity-90">{outcome.hint}</div></div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1 rounded-2xl bg-black/55 px-4 py-3 backdrop-blur">
                <div className="text-[16px] font-medium">{idle}</div>
                <div className="truncate text-[12.5px] opacity-75">
                  {todays.length ? `${todays.length} punched today · last: ${emps.find(e => e.id === todays[0].employeeId)?.name ?? '—'} ${todays[0].outTime || todays[0].inTime}` : 'Nobody has punched yet today'}
                </div>
              </div>
              <button onClick={() => void scan(true)} disabled={phase !== 'ready'}
                className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-accent text-accent-fg shadow-xl disabled:opacity-50" aria-label="Scan now">
                <ScanFace size={26} />
              </button>
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
};

/* ---------------------------------- App ------------------------------------ */

const Gate: React.FC = () => {
  const { signOut } = useAuth();
  const [unitId, setUnitIdState] = useState<number | null>(() => deviceUnit.get());
  const setUnitId = (id: number | null) => { deviceUnit.set(id); setUnitIdState(id); };
  const [asking, setAsking] = useState(false);
  const [admin, setAdmin] = useState<Admin | null>(null);

  if (admin) {
    return <Manage admin={admin} unitId={unitId} setUnitId={setUnitId} onLock={() => setAdmin(null)} onSignOutDevice={() => { setAdmin(null); signOut(); }} />;
  }
  return (
    <>
      <Scan unitId={unitId} onManage={() => setAsking(true)} />
      {asking && <div className="app-root"><AdminGate onCancel={() => setAsking(false)} onOpen={a => { setAsking(false); setAdmin(a); }} /></div>}
    </>
  );
};

/**
 * The attendance-only app for a device at the gate (also the page the Android app opens). Signed
 * in once per device, it opens straight on the face scan; managing people needs an admin's
 * password every time. It loads only the attendance collections, whoever is signed in.
 */
const PunchApp: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  useDeviceChrome();
  if (isLoading) return <Shell className="items-center justify-center"><BrandLoader size={72} /></Shell>;
  if (!isAuthenticated) return <DeviceSetup />;
  return <StoreGate only={ONLY}><Gate /></StoreGate>;
};

export default PunchApp;
