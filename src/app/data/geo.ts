/**
 * Optional location check for attendance. A unit with a point and a radius can either note where
 * each punch was taken (RECORD) or refuse punches taken away from it (ENFORCE). Units without a
 * point, and installs without units, never ask the device for its location.
 */
import { units, type Employee, type PunchPlace, type Unit } from './hr';

export interface Position { lat: number; lng: number; accuracyM: number }

/** Great-circle distance between two points, in metres. */
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

let last: { at: number; pos: Position } | null = null;
/** A gate device does not move: one fix serves the punches of the next minute. */
const REUSE_MS = 60_000;

/** This device's position. Rejects with a readable message when it is off, refused or too slow. */
export function currentPosition(fresh = false): Promise<Position> {
  if (!fresh && last && Date.now() - last.at < REUSE_MS) return Promise.resolve(last.pos);
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) { reject(new Error('This device cannot give its location.')); return; }
    navigator.geolocation.getCurrentPosition(
      p => {
        const pos = { lat: p.coords.latitude, lng: p.coords.longitude, accuracyM: Math.round(p.coords.accuracy) };
        last = { at: Date.now(), pos };
        resolve(pos);
      },
      e => reject(new Error(
        e.code === e.PERMISSION_DENIED ? 'Location is not allowed for this app. Allow it in the device settings.'
          : e.code === e.TIMEOUT ? 'The device took too long to find its location. Try again near a window or outdoors.'
          : 'The location is not available. Turn on GPS / Location and try again.')),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 30_000 },
    );
  });
}

export const hasPoint = (u: Unit | undefined): u is Unit & { lat: number; lng: number } =>
  !!u && typeof u.lat === 'number' && typeof u.lng === 'number' && Number.isFinite(u.lat) && Number.isFinite(u.lng);

/** GPS is rarely exact: this much of the reported error is forgiven at the edge of the radius. */
const MAX_FORGIVEN_M = 100;

export type PlaceCheck =
  | { ok: true; place?: PunchPlace; note?: string }
  | { ok: false; title: string; hint: string };

/**
 * Decide where a punch counts. The unit is the employee's own, else the one this device is set to.
 * No unit, no point or check OFF: the punch goes through with at most the unit noted.
 */
export async function checkPlace(employee: Employee | undefined, deviceUnitId?: number | null): Promise<PlaceCheck> {
  const unit = units.get(employee?.unitId ?? deviceUnitId ?? -1) ?? (deviceUnitId != null ? units.get(deviceUnitId) : undefined);
  if (!unit) return { ok: true };
  if (unit.check === 'OFF' || !hasPoint(unit)) return { ok: true, place: { unitId: unit.id } };

  let pos: Position;
  try {
    pos = await currentPosition();
  } catch (e) {
    const why = e instanceof Error ? e.message : 'The location is not available.';
    if (unit.check === 'ENFORCE') return { ok: false, title: 'Location needed to punch', hint: `${unit.name} only takes punches at the unit. ${why}` };
    return { ok: true, place: { unitId: unit.id }, note: 'Location not available' };
  }
  const d = Math.round(distanceM(pos, unit));
  const inside = d <= unit.radiusM + Math.min(pos.accuracyM, MAX_FORGIVEN_M);
  const place: PunchPlace = { unitId: unit.id, lat: +pos.lat.toFixed(6), lng: +pos.lng.toFixed(6), accuracyM: pos.accuracyM, distanceM: d, inside };
  if (!inside && unit.check === 'ENFORCE') {
    return {
      ok: false,
      title: `Not at ${unit.name}`,
      hint: `This device is about ${d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${d} m`} from the unit; punches are taken within ${unit.radiusM} m. Nobody was punched.`,
    };
  }
  return { ok: true, place, note: inside ? undefined : `Outside ${unit.name} (${d} m away)` };
}

const DEVICE_UNIT_KEY = 'hr.device.unit';
/** The unit this device stands at (a choice kept on the device). */
export const deviceUnit = {
  get: (): number | null => { try { const v = Number(localStorage.getItem(DEVICE_UNIT_KEY)); return v > 0 ? v : null; } catch { return null; } },
  set: (id: number | null) => { try { if (id) localStorage.setItem(DEVICE_UNIT_KEY, String(id)); else localStorage.removeItem(DEVICE_UNIT_KEY); } catch { /* private mode */ } },
};
