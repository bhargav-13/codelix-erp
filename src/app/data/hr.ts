/**
 * HR module: employees, shifts, daily attendance (face kiosk + manual entries),
 * leave and payroll. Rows live in the shared store, so every device sees the same data.
 */
import { collection } from './demoStore';

export type Category = 'REGULAR' | 'CONTRACTOR' | 'WORK_BASIS';

export interface Shift {
  id: number;
  name: string;
  start: string; // HH:mm
  end: string;
  graceMinutes: number;
  weeklyOff: number; // 0 = Sunday
}

export interface Employee {
  id: number;
  code: string;
  name: string;
  phone: string;
  department: string;
  designation: string;
  category: Category;
  shiftId: number;
  joinDate: string;
  monthlySalary: number;
  active: boolean;
  /** 128-number faceprint captured at enrolment; null / missing until a face is enrolled. */
  faceDescriptor?: number[] | null;
  /** Small JPEG data URL (max 160px wide) of the enrolled face. */
  faceThumb?: string | null;
  /** ISO timestamp of the enrolment. */
  faceEnrolledAt?: string | null;
  /** The unit (site) this person works at; empty = any. */
  unitId?: number | null;
}

/** OFF = no location check, RECORD = punch anywhere but note where, ENFORCE = refuse punches away from the unit. */
export type GeoCheck = 'OFF' | 'RECORD' | 'ENFORCE';

/** A site attendance is taken at (a factory, a plant, a godown). The location part is optional. */
export interface Unit {
  id: number;
  name: string;
  address?: string;
  lat?: number | null;
  lng?: number | null;
  /** How far from the point still counts as at the unit, in metres. */
  radiusM: number;
  check: GeoCheck;
}

/** Where a punch was taken, when the unit's location check is on. */
export interface PunchPlace {
  unitId?: number;
  lat?: number;
  lng?: number;
  accuracyM?: number;
  /** Distance from the unit's point, in metres. */
  distanceM?: number;
  inside?: boolean;
}

export type AttendanceStatus = 'PRESENT' | 'LATE' | 'HALF_DAY' | 'ABSENT' | 'LEAVE' | 'WEEK_OFF';

/** FACE = recognised at the kiosk, MANUAL = picked or corrected by a person, SAMPLE = starting sample history. */
export type AttendanceSource = 'FACE' | 'MANUAL' | 'SAMPLE';

export interface PunchLog {
  at: string; // ISO timestamp
  kind: 'IN' | 'OUT';
  source: 'FACE' | 'MANUAL';
  /** Face match distance for FACE punches (lower is closer). */
  distance?: number;
  place?: PunchPlace;
}

export interface Attendance {
  id: number;
  employeeId: number;
  date: string; // yyyy-mm-dd
  inTime?: string;
  outTime?: string;
  status: AttendanceStatus;
  source: AttendanceSource;
  /** Every kiosk punch of the day, oldest first. */
  punches?: PunchLog[];
  /** Why an admin changed the entry. */
  note?: string;
  /** ISO timestamp of the last manual correction. */
  editedAt?: string;
  /** Unit of the day's first punch. */
  unitId?: number;
  /** A punch of the day was taken away from the unit (units that only record the location). */
  outside?: boolean;
}

export interface LeaveRequest {
  id: number;
  employeeId: number;
  type: 'Casual' | 'Sick' | 'Earned';
  from: string;
  to: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export const DEPARTMENTS = ['Production', 'Forging', 'Plating', 'Quality', 'Dispatch', 'Accounts', 'Maintenance'];

// Deterministic pseudo-random so the starting sample set is the same every time it is generated.
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export const iso = (d: Date) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};

const pad = (n: number) => String(n).padStart(2, '0');
/** yyyy-mm-dd -> local Date at midnight (new Date('yyyy-mm-dd') would be UTC). */
export const parseDay = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
export const addDays = (date: string, n: number) => {
  const d = parseDay(date);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const mins = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};
const addMinutes = (t: string, m: number) => {
  const x = (((mins(t) + m) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
};

const FIRST = ['Ramesh', 'Suresh', 'Mahesh', 'Kiran', 'Vijay', 'Anil', 'Prakash', 'Dinesh', 'Jignesh', 'Hitesh', 'Nilesh', 'Paresh',
  'Bhavesh', 'Ketan', 'Mitesh', 'Pooja', 'Hetal', 'Komal', 'Nisha', 'Rekha', 'Sanjay', 'Ashok', 'Deepak', 'Manoj'];
const LAST = ['Patel', 'Shah', 'Solanki', 'Parmar', 'Chauhan', 'Rathod', 'Vaghela', 'Makwana', 'Joshi', 'Desai', 'Mehta', 'Gohil'];
const DESIG: Record<string, string[]> = {
  Production: ['Machine Operator', 'Line Supervisor', 'Helper'],
  Forging: ['Forging Operator', 'Hammer Man', 'Furnace Operator'],
  Plating: ['Plating Operator', 'Chemist'],
  Quality: ['QC Inspector', 'QC Head'],
  Dispatch: ['Packer', 'Dispatch Incharge'],
  Accounts: ['Accountant', 'Billing Executive'],
  Maintenance: ['Electrician', 'Fitter'],
};

export const shifts = collection<Shift>('hr.shifts', () => [
  { id: 1, name: 'General', start: '09:00', end: '18:00', graceMinutes: 15, weeklyOff: 0 },
  { id: 2, name: 'Morning', start: '07:00', end: '15:00', graceMinutes: 10, weeklyOff: 0 },
  { id: 3, name: 'Night', start: '20:00', end: '04:00', graceMinutes: 10, weeklyOff: 6 },
]);

/** Units start empty: attendance works without any, and location checks begin only once one is set up. */
export const units = collection<Unit>('hr.units', () => []);

// Sample employees start without a face: each one is enrolled on the Employees page.
export const employees = collection<Employee>('hr.employees', () => {
  const r = rng(42);
  return Array.from({ length: 28 }, (_, i) => {
    const dept = DEPARTMENTS[Math.floor(r() * DEPARTMENTS.length)];
    const desig = DESIG[dept][Math.floor(r() * DESIG[dept].length)];
    const join = new Date();
    join.setDate(join.getDate() - Math.floor(60 + r() * 1500));
    return {
      id: i + 1,
      code: `EMP${String(101 + i)}`,
      name: `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`,
      phone: `9${Math.floor(100000000 + r() * 899999999)}`,
      department: dept,
      designation: desig,
      category: (r() < 0.75 ? 'REGULAR' : r() < 0.5 ? 'CONTRACTOR' : 'WORK_BASIS') as Category,
      shiftId: r() < 0.6 ? 1 : r() < 0.7 ? 2 : 3,
      joinDate: iso(join),
      monthlySalary: Math.round((12000 + r() * 28000) / 500) * 500,
      active: r() > 0.06,
      faceDescriptor: null,
      faceThumb: null,
      faceEnrolledAt: null,
    };
  });
});

// Sample history up to yesterday, marked SAMPLE so it is never mistaken for a real punch.
export const attendance = collection<Attendance>('hr.attendance', () => {
  const r = rng(7);
  const emps = employees.all();
  const shiftList = shifts.all();
  const rows: Attendance[] = [];
  let id = 1;
  const today = new Date();
  for (let back = 75; back >= 1; back--) {
    const day = new Date(today);
    day.setDate(today.getDate() - back);
    const date = iso(day);
    for (const e of emps) {
      if (!e.active || date < e.joinDate) continue;
      const shift = shiftList.find(s => s.id === e.shiftId) ?? shiftList[0];
      if (day.getDay() === shift.weeklyOff) {
        rows.push({ id: id++, employeeId: e.id, date, status: 'WEEK_OFF', source: 'SAMPLE' });
        continue;
      }
      const roll = r();
      if (roll < 0.05) { rows.push({ id: id++, employeeId: e.id, date, status: 'ABSENT', source: 'SAMPLE' }); continue; }
      if (roll < 0.08) { rows.push({ id: id++, employeeId: e.id, date, status: 'LEAVE', source: 'SAMPLE' }); continue; }
      const late = roll > 0.86 ? Math.floor(20 + r() * 40) : Math.floor(-10 + r() * 14);
      const half = roll > 0.97;
      rows.push({
        id: id++,
        employeeId: e.id,
        date,
        inTime: addMinutes(shift.start, late),
        outTime: addMinutes(shift.end, half ? -240 : Math.floor(r() * 50) - 5),
        status: half ? 'HALF_DAY' : late > shift.graceMinutes ? 'LATE' : 'PRESENT',
        source: 'SAMPLE',
      });
    }
  }
  return rows;
});

export const leaves = collection<LeaveRequest>('hr.leaves', () => {
  const d = (offset: number) => { const x = new Date(); x.setDate(x.getDate() + offset); return iso(x); };
  return [
    { id: 1, employeeId: 3, type: 'Casual', from: d(2), to: d(3), reason: 'Family function', status: 'PENDING' },
    { id: 2, employeeId: 8, type: 'Sick', from: d(-1), to: d(0), reason: 'Fever', status: 'PENDING' },
    { id: 3, employeeId: 12, type: 'Earned', from: d(10), to: d(14), reason: 'Native place visit', status: 'APPROVED' },
    { id: 4, employeeId: 5, type: 'Casual', from: d(-12), to: d(-12), reason: 'Bank work', status: 'APPROVED' },
    { id: 5, employeeId: 19, type: 'Sick', from: d(-20), to: d(-18), reason: 'Back pain', status: 'REJECTED' },
  ];
});

/**
 * Delete an employee together with their attendance and leave rows. A new employee takes the next
 * free id, which can be the one just freed: rows left behind would then show up as theirs.
 * Finalised payroll runs are snapshots and keep the person.
 */
export function removeEmployee(id: number) {
  for (const a of attendance.all().filter(x => x.employeeId === id)) attendance.remove(a.id);
  for (const l of leaves.all().filter(x => x.employeeId === id)) leaves.remove(l.id);
  employees.remove(id);
}

/* ------------------------------- attendance rules ------------------------------- */

/** Working less than this share of the shift counts as a half day. */
export const HALF_DAY_BELOW = 0.6;
/** One person cannot be punched twice within this many seconds (stops a double punch at the kiosk). */
export const PUNCH_COOLDOWN_SECONDS = 60;

const isOvernight = (s: Shift) => mins(s.end) <= mins(s.start);
const shiftMinutes = (s: Shift) => ((mins(s.end) - mins(s.start) + 1440) % 1440) || 1440;

export const shiftOf = (e: Employee | undefined, list: Shift[] = shifts.all()): Shift | undefined =>
  list.find(s => s.id === e?.shiftId) ?? list[0];

/** Minutes between in and out; an out time earlier than the in time means it is past midnight. */
export function workedMinutes(inTime?: string, outTime?: string): number | null {
  if (!inTime || !outTime) return null;
  return (mins(outTime) - mins(inTime) + 1440) % 1440;
}

/** Present / late / half day worked out from the in and out times against the shift. */
export function statusFromTimes(shift: Shift | undefined, inTime: string, outTime?: string): AttendanceStatus {
  if (!shift) return 'PRESENT';
  const worked = workedMinutes(inTime, outTime);
  if (worked != null && worked < shiftMinutes(shift) * HALF_DAY_BELOW) return 'HALF_DAY';
  let lateBy = mins(inTime) - mins(shift.start);
  // Night shift: a punch after midnight is still the same shift.
  if (isOvernight(shift) && lateBy < -720) lateBy += 1440;
  return lateBy > shift.graceMinutes ? 'LATE' : 'PRESENT';
}

/** employeeId|date -> row. When two rows exist for one day the newest wins. */
export function indexAttendance(att: Attendance[]): Map<string, Attendance> {
  const map = new Map<string, Attendance>();
  for (const a of att) {
    const k = `${a.employeeId}|${a.date}`;
    if (!map.has(k)) map.set(k, a);
  }
  return map;
}

/** employeeId|date for every day covered by an approved leave. */
export function approvedLeaveDays(list: LeaveRequest[]): Set<string> {
  const out = new Set<string>();
  for (const l of list) {
    if (l.status !== 'APPROVED' || !l.from || !l.to) continue;
    for (let d = l.from, n = 0; d <= l.to && n < 366; d = addDays(d, 1), n++) out.add(`${l.employeeId}|${d}`);
  }
  return out;
}

/** What a day counts as. NOT_PUNCHED = today, nothing yet. NONE = future, or before joining. */
export type DayStatus = AttendanceStatus | 'NOT_PUNCHED' | 'NONE';

/**
 * The status of one employee on one day, used by both the register and payroll:
 * a real punch or an admin entry wins; otherwise approved leave, then the weekly off,
 * and a past working day with nothing recorded is absent.
 */
export function dayStatus(
  e: Employee, date: string, row: Attendance | undefined,
  ctx: { shift?: Shift; leaveDays: Set<string>; today: string },
): DayStatus {
  if (row && (row.inTime || row.status !== 'ABSENT')) return row.status;
  if (date > ctx.today || (e.joinDate && date < e.joinDate)) return 'NONE';
  if (ctx.leaveDays.has(`${e.id}|${date}`)) return 'LEAVE';
  if (row) return 'ABSENT';
  if (ctx.shift && parseDay(date).getDay() === ctx.shift.weeklyOff) return 'WEEK_OFF';
  return date === ctx.today ? 'NOT_PUNCHED' : 'ABSENT';
}

export type PunchResult =
  | { kind: 'IN' | 'OUT'; time: string; date: string }
  | { kind: 'COOLDOWN'; last: 'IN' | 'OUT'; time: string; waitSeconds: number };

/**
 * Record a punch. No open punch today -> IN, otherwise OUT. A punch after an OUT re-opens the day
 * (first in and last out are kept). A night-shift punch the next morning closes yesterday's entry.
 */
export function punch(
  employeeId: number, source: 'FACE' | 'MANUAL',
  opts: { at?: Date; distance?: number; place?: PunchPlace } = {},
): PunchResult {
  const at = opts.at ?? new Date();
  const today = iso(at);
  const time = hhmm(at);
  const emp = employees.get(employeeId);
  const shift = shiftOf(emp);
  const rows = attendance.all();
  let row = rows.find(a => a.employeeId === employeeId && a.date === today);
  if (!row?.inTime && shift && isOvernight(shift) && mins(time) <= mins(shift.end) + 240) {
    const open = rows.find(a => a.employeeId === employeeId && a.date === addDays(today, -1) && a.inTime && !a.outTime);
    if (open) row = open;
  }

  const log = row?.punches ?? [];
  const last = log[log.length - 1];
  if (last) {
    const since = (at.getTime() - new Date(last.at).getTime()) / 1000;
    if (since >= 0 && since < PUNCH_COOLDOWN_SECONDS) {
      return { kind: 'COOLDOWN', last: last.kind, time: hhmm(new Date(last.at)), waitSeconds: Math.ceil(PUNCH_COOLDOWN_SECONDS - since) };
    }
  }

  const kind: 'IN' | 'OUT' = row?.inTime && !row.outTime ? 'OUT' : 'IN';
  const entry: PunchLog = { at: at.toISOString(), kind, source };
  if (opts.distance != null) entry.distance = Math.round(opts.distance * 1000) / 1000;
  if (opts.place) entry.place = opts.place;
  const punches = [...log, entry];
  // The entry stays FACE only while every punch on it came from the kiosk camera.
  const rowSource: AttendanceSource = punches.every(p => p.source === 'FACE') && (!row?.inTime || row.source === 'FACE') ? 'FACE' : 'MANUAL';

  const where: Partial<Attendance> = {};
  const unitId = row?.unitId ?? punches.find(p => p.place?.unitId != null)?.place?.unitId;
  if (unitId != null) where.unitId = unitId;
  if (punches.some(p => p.place?.inside === false)) where.outside = true;

  if (!row) {
    attendance.create({ employeeId, date: today, inTime: time, status: statusFromTimes(shift, time), source: rowSource, punches, ...where });
  } else if (kind === 'OUT') {
    attendance.update(row.id, { outTime: time, status: statusFromTimes(shift, row.inTime!, time), source: rowSource, punches, ...where });
  } else {
    const inTime = row.inTime ?? time;
    attendance.update(row.id, { inTime, outTime: undefined, status: statusFromTimes(shift, inTime), source: rowSource, punches, ...where });
  }
  return { kind, time, date: row?.date ?? today };
}

/* ----------------------------------- payroll ----------------------------------- */

export interface PayslipLine {
  employee: Employee;
  present: number;
  late: number;
  halfDays: number;
  leave: number;
  weekOff: number;
  absent: number;
  payableDays: number;
  gross: number;
  pf: number;
  esic: number;
  pt: number;
  net: number;
}

/**
 * Payroll for a calendar month from attendance and approved leave (simplified rules):
 * payable days = present + late + half days x 0.5 + approved leave + weekly offs;
 * gross = monthly salary / days in month x payable days. For regular staff PF is 12% of basic
 * (half of gross, capped at 15,000), ESIC 0.75% when salary is up to 21,000, PT 200 when gross is 12,000 or more.
 * Days after today and days before the joining date are not counted.
 */
export function computePayroll(
  year: number, month: number, emps: Employee[], att: Attendance[],
  leaveList: LeaveRequest[] = leaves.all(), shiftList: Shift[] = shifts.all(), today: string = iso(new Date()),
): PayslipLine[] {
  const prefix = `${year}-${pad(month + 1)}`;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const byKey = indexAttendance(att.filter(a => a.date.startsWith(prefix)));
  const leaveDays = approvedLeaveDays(leaveList);
  return emps.filter(e => e.active).map(employee => {
    const shift = shiftOf(employee, shiftList);
    const n: Record<DayStatus, number> = { PRESENT: 0, LATE: 0, HALF_DAY: 0, ABSENT: 0, LEAVE: 0, WEEK_OFF: 0, NOT_PUNCHED: 0, NONE: 0 };
    for (let d = 1; d <= daysInMonth; d++) {
      const date = `${prefix}-${pad(d)}`;
      n[dayStatus(employee, date, byKey.get(`${employee.id}|${date}`), { shift, leaveDays, today })] += 1;
    }
    const payableDays = n.PRESENT + n.LATE + n.HALF_DAY * 0.5 + n.LEAVE + n.WEEK_OFF;
    const gross = Math.round((employee.monthlySalary / daysInMonth) * payableDays);
    const statutory = employee.category === 'REGULAR';
    const pf = statutory ? Math.round(Math.min(gross * 0.5, 15000) * 0.12) : 0;
    const esic = statutory && employee.monthlySalary <= 21000 ? Math.round(gross * 0.0075) : 0;
    const pt = statutory && gross >= 12000 ? 200 : 0;
    return {
      employee, present: n.PRESENT, late: n.LATE, halfDays: n.HALF_DAY, leave: n.LEAVE, weekOff: n.WEEK_OFF, absent: n.ABSENT,
      payableDays, gross, pf, esic, pt, net: gross - pf - esic - pt,
    };
  });
}

/** One employee's line in a finalised payroll run: a snapshot, so later edits do not change a closed month. */
export interface PayrollRunLine {
  employeeId: number;
  code: string;
  name: string;
  department: string;
  designation: string;
  category: Category;
  monthlySalary: number;
  present: number;
  late: number;
  halfDays: number;
  leave: number;
  weekOff: number;
  absent: number;
  payableDays: number;
  gross: number;
  pf: number;
  esic: number;
  pt: number;
  net: number;
}

export interface PayrollRun {
  id: number;
  month: string; // yyyy-mm
  finalisedAt: string; // ISO timestamp
  finalisedBy: string;
  employees: number;
  gross: number;
  deductions: number;
  net: number;
  lines: PayrollRunLine[];
}

export const payrollRuns = collection<PayrollRun>('hr.payrollRuns', () => []);

export const toRunLine = (l: PayslipLine): PayrollRunLine => ({
  employeeId: l.employee.id, code: l.employee.code, name: l.employee.name, department: l.employee.department,
  designation: l.employee.designation, category: l.employee.category, monthlySalary: l.employee.monthlySalary,
  present: l.present, late: l.late, halfDays: l.halfDays, leave: l.leave, weekOff: l.weekOff, absent: l.absent,
  payableDays: l.payableDays, gross: l.gross, pf: l.pf, esic: l.esic, pt: l.pt, net: l.net,
});
