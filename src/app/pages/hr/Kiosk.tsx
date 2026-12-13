import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Camera, CameraOff, CheckCircle2, Clock, Hand, RefreshCw, ScanFace } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PUNCH_COOLDOWN_SECONDS, attendance, employees, iso, punch, type Employee, type PunchResult } from '../../data/hr';
import { useFaceCamera } from '../../components/FaceCapture';
import {
  FACE_AMBIGUITY_MARGIN, FACE_MATCH_THRESHOLD, detectFaces, grabFrame, isDescriptor, mainFaces, matchQuality,
  nearestFace, similarityPercent,
} from '../../../lib/faceApi';
import { Badge, Button, Card, PageHeader, Select, cx } from '../../ui';

const AUTO_SCAN_MS = 2500;
const RESULT_MS = 8000;
const AUTO_KEY = 'hr.kiosk.autoScan';

type Outcome =
  | { kind: 'punched'; employee: Employee; punch: 'IN' | 'OUT'; time: string; source: 'FACE' | 'MANUAL'; distance?: number }
  | { kind: 'cooldown'; employee: Employee; last: 'IN' | 'OUT'; time: string; waitSeconds: number }
  | { kind: 'problem'; title: string; hint: string };

const initials = (name: string) => name.split(' ').map(s => s[0]).join('').slice(0, 2);

/**
 * Attendance kiosk. The camera frame is matched in the browser against the enrolled faceprints;
 * the nearest active employee is punched when the match distance is within FACE_MATCH_THRESHOLD.
 * Anyone the camera cannot recognise can be punched by hand, which is recorded as a manual punch.
 */
const Kiosk: React.FC = () => {
  const emps = employees.use().filter(e => e.active);
  const att = attendance.use();
  const [cameraOn, setCameraOn] = useState(true);
  const { videoRef, phase, error, retry } = useFaceCamera(cameraOn);
  const [auto, setAuto] = useState(() => { try { return localStorage.getItem(AUTO_KEY) === '1'; } catch { return false; } });
  const [scanning, setScanning] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [manualId, setManualId] = useState('');
  const [now, setNow] = useState(new Date());
  const busy = useRef(false);
  // The person auto-scan handled last: skipped until they step away, so standing there never punches twice.
  const lastAuto = useRef<number | null>(null);
  const misses = useRef(0);

  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (!outcome) return;
    const t = setTimeout(() => setOutcome(null), RESULT_MS);
    return () => clearTimeout(t);
  }, [outcome]);

  const enrolled = emps.filter(e => isDescriptor(e.faceDescriptor));

  const report = (employee: Employee, r: PunchResult, source: 'FACE' | 'MANUAL', distance?: number) => {
    if (r.kind === 'COOLDOWN') setOutcome({ kind: 'cooldown', employee, last: r.last, time: r.time, waitSeconds: r.waitSeconds });
    else setOutcome({ kind: 'punched', employee, punch: r.kind, time: r.time, source, distance });
  };

  const scan = async (mode: 'button' | 'auto') => {
    if (busy.current || phase !== 'ready') return;
    busy.current = true;
    if (mode === 'button') { setScanning(true); setOutcome(null); }
    const problem = (title: string, hint: string) => setOutcome({ kind: 'problem', title, hint });
    try {
      const frame = grabFrame(videoRef.current);
      if (!frame) {
        if (mode === 'button') problem('Camera is not ready yet', 'Wait a moment and try again.');
        return;
      }
      const faces = mainFaces(await detectFaces(frame));
      if (!faces.length) {
        // Two empty frames in a row = the person has left (one alone can be a blink of the detector).
        if (++misses.current >= 2) lastAuto.current = null;
        if (mode === 'button') problem('No face found', 'Stand in front of the camera in good light and try again.');
        return;
      }
      misses.current = 0;
      if (faces.length > 1) {
        problem('More than one face in view', 'One person at a time, please.');
        return;
      }
      // Read the store now, not from the last render: another device may have enrolled someone since.
      const people = employees.all().filter(e => e.active && isDescriptor(e.faceDescriptor));
      const best = nearestFace(faces[0].descriptor, people.map(e => ({ id: e.id, descriptor: e.faceDescriptor as number[] })));
      if (!best) {
        problem('No faces are enrolled yet', 'Enrol each person on the Employees page, or use the manual punch below.');
        return;
      }
      if (best.distance > FACE_MATCH_THRESHOLD) {
        lastAuto.current = null;
        problem('Face not recognised',
          `The closest enrolled face is at distance ${best.distance.toFixed(2)}; a match needs ${FACE_MATCH_THRESHOLD} or less. Try again in better light, or use the manual punch below.`);
        return;
      }
      const who = people.find(e => e.id === best.id)!;
      const other = best.runnerUp && best.runnerUp.distance <= FACE_MATCH_THRESHOLD
        && best.runnerUp.distance - best.distance < FACE_AMBIGUITY_MARGIN ? people.find(e => e.id === best.runnerUp!.id) : undefined;
      if (other) {
        lastAuto.current = null;
        problem('Not sure who this is', `It could be ${who.name} or ${other.name}. Nobody was punched: use the manual punch below.`);
        return;
      }
      if (mode === 'auto' && lastAuto.current === who.id) return;
      lastAuto.current = who.id;
      report(who, punch(who.id, 'FACE', { distance: best.distance }), 'FACE', best.distance);
    } catch (e) {
      problem('The face check failed', e instanceof Error && e.message ? e.message : 'Please try again.');
    } finally {
      busy.current = false;
      setScanning(false);
    }
  };

  const scanRef = useRef(scan);
  useEffect(() => { scanRef.current = scan; });
  useEffect(() => {
    if (!auto || phase !== 'ready') return;
    const t = setInterval(() => { if (!document.hidden) void scanRef.current('auto'); }, AUTO_SCAN_MS);
    return () => clearInterval(t);
  }, [auto, phase]);

  const toggleAuto = (on: boolean) => {
    setAuto(on);
    lastAuto.current = null;
    try { localStorage.setItem(AUTO_KEY, on ? '1' : '0'); } catch { /* private mode */ }
  };

  const manualPunch = () => {
    const e = emps.find(x => x.id === Number(manualId));
    if (!e) return;
    report(e, punch(e.id, 'MANUAL'), 'MANUAL');
    setManualId('');
  };

  const today = iso(now);
  const todays = att.filter(a => a.date === today && a.inTime);

  const idle = phase === 'starting' ? 'Starting the camera…'
    : phase === 'models' ? 'Loading face recognition… the first time takes a few seconds'
    : phase === 'off' ? 'The camera is off. Turn it on to scan, or use the manual punch below.'
    : auto ? 'Auto-scan is on. Step in front of the camera.'
    : 'Look at the camera and press Scan face';

  return (
    <>
      <PageHeader title="Face kiosk" subtitle="Scan a face to punch in or out. The first punch of the day is IN, the next is OUT." />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="overflow-hidden">
          <div className="relative grid aspect-[3/4] place-items-center bg-gray-950 text-white sm:aspect-video">
            <video ref={videoRef} autoPlay muted playsInline className={cx('absolute inset-0 h-full w-full -scale-x-100 object-cover', (phase === 'off' || phase === 'error') && 'hidden')} />
            <div className={cx('relative z-10 grid h-48 w-48 place-items-center rounded-[2rem] border-2', scanning ? 'border-emerald-400' : 'border-white/30')}>
              {scanning && <div className="absolute inset-x-3 top-3 h-0.5 animate-[scan_1.3s_ease-in-out_infinite] bg-emerald-400 shadow-[0_0_12px_2px_rgba(52,211,153,.7)]" />}
              {(phase === 'off' || phase === 'error') && <ScanFace size={64} className="opacity-40" />}
            </div>
            <div className="absolute left-4 top-4 z-10 text-left [text-shadow:0_1px_4px_rgba(0,0,0,.7)]">
              <div className="text-[28px] font-semibold tabular-nums">{now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
              <div className="text-[13px] opacity-80">{now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
            </div>
            <div role="status" aria-live="polite" className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/70 to-transparent px-5 pb-5 pt-10 text-center">
              {phase === 'error' ? (
                <div className="mx-auto max-w-md">
                  <div className="flex items-center justify-center gap-2 text-[16px] font-medium"><AlertTriangle size={18} className="text-amber-400" />Camera not available</div>
                  <div className="mt-1 text-[13px] opacity-85">{error}</div>
                  <div className="mt-1 text-[13px] opacity-85">You can still punch people manually below.</div>
                  <button onClick={retry} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-white/15 px-3 py-1.5 text-[13px] font-medium hover:bg-white/25"><RefreshCw size={14} />Try again</button>
                </div>
              ) : scanning ? (
                <div className="text-[16px]">Recognising…</div>
              ) : outcome?.kind === 'punched' ? (
                <div className="flex items-center justify-center gap-3 text-left">
                  {outcome.employee.faceThumb
                    ? <img src={outcome.employee.faceThumb} alt="" className="h-12 w-12 shrink-0 rounded-full border-2 border-emerald-400 object-cover" />
                    : <CheckCircle2 size={28} className="shrink-0 text-emerald-400" />}
                  <div>
                    <div className="text-[17px]"><b>{outcome.employee.name}</b> · Punch {outcome.punch} at {outcome.time}</div>
                    <div className="text-[12px] opacity-80">
                      {outcome.source === 'FACE' && outcome.distance != null
                        ? `${matchQuality(outcome.distance)} · similarity ${similarityPercent(outcome.distance)}% · distance ${outcome.distance.toFixed(2)} (limit ${FACE_MATCH_THRESHOLD})`
                        : 'Manual punch'}
                    </div>
                  </div>
                </div>
              ) : outcome?.kind === 'cooldown' ? (
                <div>
                  <div className="flex items-center justify-center gap-2 text-[16px]"><Clock size={18} className="text-amber-400" /><span><b>{outcome.employee.name}</b> already punched {outcome.last} at {outcome.time}</span></div>
                  <div className="mt-1 text-[13px] opacity-85">Nothing was recorded. The next punch is possible in {outcome.waitSeconds} seconds.</div>
                </div>
              ) : outcome?.kind === 'problem' ? (
                <div className="mx-auto max-w-lg">
                  <div className="flex items-center justify-center gap-2 text-[16px] font-medium"><AlertTriangle size={18} className="text-amber-400" />{outcome.title}</div>
                  <div className="mt-1 text-[13px] opacity-85">{outcome.hint}</div>
                </div>
              ) : (
                <div className="opacity-85">{idle}</div>
              )}
            </div>
            <button
              onClick={() => setCameraOn(v => !v)}
              className="absolute right-4 top-4 z-10 rounded-full bg-black/40 p-2 hover:bg-black/60"
              title={cameraOn ? 'Turn camera off' : 'Turn camera on'} aria-label={cameraOn ? 'Turn camera off' : 'Turn camera on'}
            >
              {cameraOn ? <CameraOff size={18} /> : <Camera size={18} />}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line p-4">
            <Button icon={<ScanFace size={16} />} onClick={() => void scan('button')} loading={scanning} disabled={phase !== 'ready'}>Scan face</Button>
            <label className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" checked={auto} onChange={e => toggleAuto(e.target.checked)} />
              Auto-scan every {AUTO_SCAN_MS / 1000} seconds
            </label>
            <span className="ml-auto text-[12px] text-ink-3">
              {enrolled.length} of {emps.length} active employees have a face enrolled · <Link to="/hr/employees" className="text-accent hover:underline">Enrol faces</Link>
            </span>
          </div>

          <div className="border-t border-line p-4">
            <div className="mb-2 flex items-center gap-2 text-[13px] font-semibold"><Hand size={15} />Manual punch</div>
            <div className="flex flex-wrap items-center gap-2">
              <Select className="field min-w-[220px] max-w-xs flex-1" value={manualId} onChange={e => setManualId(e.target.value)} placeholder="Pick the employee">
                {emps.map(e => <option key={e.id} value={e.id} data-hint={`${e.code} · ${e.department}`}>{e.name}</option>)}
              </Select>
              <Button variant="outline" onClick={manualPunch} disabled={!manualId}>Punch manually</Button>
            </div>
            <p className="mt-2 text-[12px] text-ink-3">
              For anyone the camera does not recognise. It is saved as a manual punch, so the register shows it was not a face match.
            </p>
          </div>
        </Card>

        <Card title={`Today's punches · ${todays.length}`}>
          <div className="max-h-[640px] overflow-y-auto px-5 pb-4">
            {[...todays].sort((a, b) => (b.outTime || b.inTime || '').localeCompare(a.outTime || a.inTime || '')).map(a => {
              const e = emps.find(x => x.id === a.employeeId);
              return (
                <div key={a.id} className="flex items-center justify-between gap-3 border-b border-line py-2.5 last:border-0">
                  <div className="flex min-w-0 items-center gap-3">
                    {e?.faceThumb
                      ? <img src={e.faceThumb} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
                      : <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-semibold">{initials(e?.name ?? '?')}</span>}
                    <div className="min-w-0">
                      <div className="truncate font-medium">{e?.name ?? 'Former employee'}</div>
                      <div className="text-[12px] text-ink-3">In {a.inTime}{a.outTime ? ` · Out ${a.outTime}` : ''} · {a.source === 'FACE' ? 'Face' : 'Manual'}</div>
                    </div>
                  </div>
                  <Badge tone={a.status === 'LATE' ? 'amber' : a.status === 'HALF_DAY' ? 'blue' : 'green'}>
                    {a.status === 'LATE' ? 'Late' : a.status === 'HALF_DAY' ? 'Half day' : 'On time'}
                  </Badge>
                </div>
              );
            })}
            {!todays.length && <div className="py-10 text-center text-ink-3">No punches yet today</div>}
          </div>
        </Card>
      </div>
      <p className="mt-3 text-[12px] text-ink-3">
        Recognition runs in this browser. A face is accepted when its match distance to an enrolled face is {FACE_MATCH_THRESHOLD} or less;
        the same person cannot be punched twice within {PUNCH_COOLDOWN_SECONDS} seconds. Wrong or missed punches are corrected in the Attendance register.
      </p>
    </>
  );
};

export default Kiosk;
