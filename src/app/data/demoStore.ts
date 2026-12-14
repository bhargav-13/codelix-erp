/**
 * Shared store behind the document-style modules (HR, job work, plating, CRM, trade …).
 *
 * Pages keep the synchronous API they always had — collection().all / get / create /
 * createMany / update / remove / use — reading from an in-memory cache. The truth now lives
 * on the server (/api/v1/store): hydrate() loads every collection after login, each write is
 * sent as a small upsert / remove change, and a light poll brings in what other users changed.
 * localStorage only mirrors the last known rows, for when the user chooses to work offline.
 */
import { useSyncExternalStore } from 'react';
import { storeApi, storeErrorStatus, type StoreRow } from '../../api/store';

const PREFIX = 'demo:';
/** Hidden field on rows created here: tells our row from another user's row that took the same id. */
const CK = '_ck';
const POLL_MS = 8000;
/** While the user is clicking or typing we look for other users' changes this often. */
const ACTIVE_POLL_MS = 2500;
/** How long after saving a new row we still check that nobody else's row replaced it. */
const CLAIM_MS = 30_000;
const RETRY_MS = [1000, 2000, 4000, 8000, 15_000, 30_000];
const MAX_SERVER_ERRORS = 5;

/** The sample modules are saved on the company server and shared between users and devices. */
export const STORE_SERVER_BACKED = true;

/**
 * boot   — nobody has loaded the store yet: reads give sample rows, nothing is saved anywhere.
 * server — hydrated: the server is the truth and every write is sent to it.
 * local  — the user chose to work offline: rows live in this browser's localStorage only.
 */
type Mode = 'boot' | 'server' | 'local';

interface Claim { key: string; at: number }

/** Sync bookkeeping for one collection while mode === 'server'. */
interface Sync {
  /** The server has this collection and we have loaded its copy. */
  remote: boolean;
  /** Sample rows to offer the server while it does not have the collection. */
  seedRows: StoreRow[] | null;
  /** id → JSON of every row as the server has it, as far as we know. */
  sent: Map<number, string>;
  version: number;
  /** write() calls the server has not confirmed yet. */
  dirty: number;
  /** The server has changes we have not loaded. */
  stale: boolean;
  /** The server refused our change: reload its copy and drop the local edits. */
  discard: boolean;
  /** The server refuses this collection altogether: it stays on this device. */
  localOnly: boolean;
  /** localOnly by design (outside this login's scope, or not on the server yet): not a refusal to warn about. */
  quiet?: boolean;
  busy: boolean;
  run: Promise<void>;
  fails: number;
  timer: ReturnType<typeof setTimeout> | null;
  /** Rows created here (id → creation key); `at` is when the server confirmed them, Infinity before that. */
  mine: Map<number, Claim>;
}

const listeners = new Set<() => void>();
const seeds = new Map<string, () => unknown[]>();
const cache = new Map<string, unknown[]>();
const sync = new Map<string, Sync>();

let mode: Mode = 'boot';
/**
 * Collections this session may load, or null for all of them. The attendance app signs in with a
 * login the server gives only a few collections to; anything else read there stays sample rows
 * on the device and is never sent.
 */
let scope: Set<string> | null = null;
/** Bumped whenever the store is torn down, so answers to an older session's requests are ignored. */
let session = 0;
/** True while a reset / clear has the server to itself. */
let paused = false;
let online = true;
/**
 * The server no longer accepts our sign-in. This backend answers 403 for that (it never sends
 * 401), and nothing the workers or the poll call is refused to a signed-in user, so a 401 / 403
 * there always means "sign in again" — never "this change is not allowed".
 */
let expired = false;
let lastError: unknown = null;

const emit = () => listeners.forEach(l => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

/* --------------------------------- Status --------------------------------- */

export interface StoreStatus {
  /** synced: everything is on the server. saving: changes are on their way. offline: they cannot get there right now. */
  state: 'synced' | 'saving' | 'offline';
  /** Changes made here that the server has not confirmed yet. */
  pending: number;
  /** False while the rows come from this device's copy only (working offline, or signed out). */
  serverBacked: boolean;
  /** The sign-in has run out: nothing more is saved until the user signs in again. */
  sessionExpired: boolean;
}

let status: StoreStatus = { state: 'offline', pending: 0, serverBacked: false, sessionExpired: false };
const statusListeners = new Set<() => void>();
const subscribeStatus = (l: () => void) => { statusListeners.add(l); return () => statusListeners.delete(l); };

function publish() {
  let pending = 0;
  let refused = false;
  for (const s of sync.values()) { pending += s.dirty; refused ||= s.localOnly && !s.quiet; }
  const serverBacked = mode === 'server';
  const sessionExpired = serverBacked && expired;
  const state: StoreStatus['state'] = !serverBacked || !online || expired || refused ? 'offline' : pending ? 'saving' : 'synced';
  if (state === status.state && pending === status.pending && serverBacked === status.serverBacked && sessionExpired === status.sessionExpired) return;
  status = { state, pending, serverBacked, sessionExpired };
  statusListeners.forEach(l => l());
}

const setOnline = (v: boolean) => { if (online !== v) { online = v; publish(); } };
const setExpired = (v: boolean) => { if (expired !== v) { expired = v; publish(); } };
/** The server answered and took our sign-in. */
const reached = () => { setOnline(true); setExpired(false); };
const signedOut = (code: number) => code === 401 || code === 403;

/** React hook: is the shared store saved, saving or offline, and how many changes are waiting. */
export const useStoreStatus = (): StoreStatus => useSyncExternalStore(subscribeStatus, () => status);

/* ------------------------------ Local mirror ------------------------------ */

function loadMirror(name: string): unknown[] | null {
  try {
    const rows = JSON.parse(localStorage.getItem(PREFIX + name) || 'null');
    return Array.isArray(rows) ? rows : null;
  } catch { return null; /* corrupted or blocked storage */ }
}

function saveMirror(name: string, rows: unknown[]) {
  try { localStorage.setItem(PREFIX + name, JSON.stringify(rows)); } catch { /* quota / private mode */ }
}

function wipeMirror() {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key);
  } catch { /* storage blocked */ }
}

/* ------------------------------- Row helpers ------------------------------ */

const rowsOf = (name: string) => (cache.get(name) ?? []) as StoreRow[];
/** A collection's sample rows; empty if its sample leans on another collection that has been emptied. */
const sample = (name: string): unknown[] => { try { return seeds.get(name)?.() ?? []; } catch { return []; } };
const maxId = (rows: { id: number }[]) => rows.reduce((m, r) => Math.max(m, r.id), 0);
const snapshot = (rows: StoreRow[]) => new Map(rows.map(r => [r.id, JSON.stringify(r)]));

/** What has to be sent so the server's copy (`sent`) becomes `rows`; new rows keep their display order. */
function diff(sent: Map<number, string>, rows: StoreRow[]) {
  const next = new Map<number, string>();
  const upsert: StoreRow[] = [];
  for (const r of rows) {
    const json = JSON.stringify(r);
    next.set(r.id, json);
    if (sent.get(r.id) !== json) upsert.push(r);
  }
  const remove = [...sent.keys()].filter(id => !next.has(id));
  return { upsert, remove, next, changed: upsert.length > 0 || remove.length > 0 };
}

/** `base` with rows removed, replaced in place, or — when new — put on top in the order given. */
function applyChange(base: StoreRow[], upsert: StoreRow[], remove: number[]): StoreRow[] {
  const gone = new Set(remove);
  const fresh = new Map(upsert.map(r => [r.id, r]));
  const kept = base.filter(r => !gone.has(r.id)).map(r => {
    const u = fresh.get(r.id);
    if (u) fresh.delete(r.id);
    return u ?? r;
  });
  return [...upsert.filter(r => fresh.has(r.id)), ...kept];
}

const newSync = (remote: boolean, seedRows: StoreRow[] | null = null): Sync => ({
  remote, seedRows, sent: new Map(), version: 0, dirty: 0, stale: false, discard: false, localOnly: false,
  busy: false, run: Promise.resolve(), fails: 0, timer: null, mine: new Map(),
});

/**
 * Take the server's copy of a collection. With keepLocal, edits made here that the server has
 * not seen yet are laid back on top of it; a row we created whose id another user's row now
 * holds moves to the next free id, so both rows survive.
 */
function load(name: string, s: Sync, incoming: StoreRow[], version: number, keepLocal: boolean) {
  // A row that has not changed stays the very object the pages already hold, so a form open on
  // one row is not reset when another user saves a different row of the same collection.
  const held = new Map(rowsOf(name).map(r => [r.id, r]));
  const server = held.size === 0 ? incoming : incoming.map(r => {
    const h = held.get(r.id);
    return h && JSON.stringify(h) === JSON.stringify(r) ? h : r;
  });
  const claims = s.mine;
  s.mine = new Map();
  let rows = server;
  if (keepLocal) {
    const local = rowsOf(name);
    const d = diff(s.sent, local);
    if (d.changed || claims.size) {
      const theirs = new Map(server.map(r => [r.id, r]));
      const changed = new Set(d.upsert.map(r => r.id));
      const now = Date.now();
      let free = Math.max(maxId(server), maxId(local));
      const upsert: StoreRow[] = [];
      for (const r of local) {
        const claim = claims.get(r.id);
        const fresh = !!claim && claim.key === r[CK] && now - claim.at <= CLAIM_MS; // unconfirmed (Infinity) counts too
        const other = theirs.get(r.id);
        if (other && r[CK] !== undefined && other[CK] !== r[CK] && (fresh || !s.sent.has(r.id))) {
          const moved = { ...r, id: ++free };
          s.mine.set(moved.id, { key: String(r[CK]), at: Infinity });
          upsert.push(moved);
          continue;
        }
        if (changed.has(r.id)) upsert.push(r);
        if (fresh) s.mine.set(r.id, claim);
      }
      if (upsert.length || d.remove.length) {
        rows = applyChange(server, upsert, d.remove);
        if (!s.dirty) s.dirty = 1;
      }
    }
  } else {
    s.dirty = 0;
  }
  cache.set(name, rows);
  saveMirror(name, rows);
  s.sent = snapshot(server);
  s.version = version;
}

/** The collection is gone from the server (someone reset the data): start again from the sample rows. */
function reseed(name: string, s: Sync): boolean {
  if (!seeds.has(name)) { cache.delete(name); sync.delete(name); return false; }
  const rows = sample(name) as StoreRow[];
  cache.set(name, rows);
  Object.assign(s, { remote: false, seedRows: rows, sent: new Map(), version: 0, dirty: 0, stale: false, discard: false, mine: new Map() });
  return true;
}

/* ------------------------------ Sending changes --------------------------- */

/** Start (or join) the one worker that talks to the server about this collection. */
function pump(name: string): Promise<void> {
  const s = sync.get(name);
  if (!s || mode !== 'server' || paused || s.localOnly) return Promise.resolve();
  if (s.busy) return s.run;
  if (s.timer) { clearTimeout(s.timer); s.timer = null; }
  s.busy = true;
  s.run = work(name, s);
  return s.run;
}

/**
 * One collection's conversation with the server, strictly in order: create it from the sample
 * rows if the server lacks it, load the server's copy when it moved on, then send what changed
 * here. Everything not yet sent goes in one request, so a burst of writes — or the writes made
 * while offline — is coalesced. Never rejects: failures are retried or dropped here.
 */
async function work(name: string, s: Sync): Promise<void> {
  const my = session;
  const alive = () => my === session && sync.get(name) === s;
  let fresh = false; // we loaded the server's copy and have sent nothing since
  try {
    while (alive() && !paused) {
      if (!s.remote) {
        const offered = s.seedRows ?? [];
        const res = await storeApi.seed(name, offered);
        if (!alive()) return;
        s.remote = true;
        s.seedRows = null;
        s.sent = snapshot(offered);
        load(name, s, res.rows, res.version, true);
        fresh = true;
        emit();
        continue;
      }
      if (s.stale || s.discard) {
        const res = await storeApi.get(name);
        if (!alive()) return;
        if (!res.exists) {
          if (!reseed(name, s)) return;
        } else {
          load(name, s, res.rows, res.version, !s.discard);
          s.stale = s.discard = false;
          fresh = true;
        }
        emit();
        continue;
      }
      const target = rowsOf(name);
      const d = diff(s.sent, target);
      if (!d.changed) { s.dirty = 0; break; }
      // A new row takes the next free id — which another user may have taken since we last
      // looked. Check the version first; if it moved, load their rows and renumber ours.
      if (!fresh && d.upsert.some(r => !s.sent.has(r.id))) {
        const versions = await storeApi.versions();
        if (!alive()) return;
        if ((versions[name] ?? 0) !== s.version) { s.stale = true; continue; }
      }
      fresh = false;
      // Send copies made from the compared JSON, so what goes out is exactly what we record as sent.
      const version = await storeApi.changes(name, d.upsert.map(r => JSON.parse(d.next.get(r.id)!) as StoreRow), d.remove);
      if (!alive()) return;
      // Our own write is exactly one step on; anything else means someone wrote in between.
      if (version !== s.version + 1) s.stale = true;
      s.version = version;
      s.sent = d.next;
      const now = Date.now();
      for (const r of d.upsert) { const c = s.mine.get(r.id); if (c && c.at === Infinity) c.at = now; }
      if (rowsOf(name) === target) s.dirty = 0;
      s.fails = 0;
      reached();
    }
    if (alive() && !paused) { s.fails = 0; reached(); }
  } catch (e) {
    if (!alive()) return;
    lastError = e;
    const code = storeErrorStatus(e);
    s.fails++;
    if (code === 0 || signedOut(code) || code === 408 || code === 429 || (code >= 500 && s.fails <= MAX_SERVER_ERRORS)) {
      // No answer, signed out or a passing server error: keep the change and try again later.
      if (code === 0) setOnline(false);
      if (signedOut(code)) setExpired(true);
      if (!paused) s.timer = setTimeout(() => { s.timer = null; void pump(name); }, RETRY_MS[Math.min(s.fails, RETRY_MS.length) - 1]);
    } else if (!s.remote || s.discard) {
      // The server will not take or give this collection at all: keep it on this device.
      s.localOnly = true;
      console.warn(`[store] "${name}" is not saved on the server (HTTP ${code}); it stays on this device.`);
    } else {
      // The server refused this change for good: drop it and show the server's copy again.
      s.discard = true;
      s.fails = 0;
      console.warn(`[store] the server refused a change to "${name}" (HTTP ${code}); reloading its copy.`);
      s.timer = setTimeout(() => { s.timer = null; void pump(name); }, 0);
    }
  } finally {
    s.busy = false;
    publish();
  }
}

/* --------------------------- Other users' changes ------------------------- */

let polling = false;
let lastPoll = 0;
let pollTimer: ReturnType<typeof setInterval> | null = null;

/** Compare the server's versions with ours and reload the collections that moved on. */
async function poll() {
  if (mode !== 'server' || paused || polling) return;
  const my = session;
  polling = true;
  lastPoll = Date.now();
  try {
    const versions = await storeApi.versions();
    if (my !== session) return;
    reached();
    for (const [name, s] of sync) {
      // A collection this scoped login was waiting for now exists on the server: take it up.
      if (s.localOnly && s.quiet && scope?.has(name) && versions[name] !== undefined) {
        Object.assign(s, { remote: true, seedRows: null, localOnly: false, quiet: false, stale: true, discard: false, fails: 0 });
      }
      // Collections with unsent work are checked by their own worker when it sends.
      if (s.remote && !s.busy && !s.dirty && (versions[name] ?? 0) !== s.version) s.stale = true;
      if (s.stale || s.dirty || !s.remote || s.timer) void pump(name);
    }
  } catch (e) {
    if (my === session) {
      const code = storeErrorStatus(e);
      if (code === 0) setOnline(false);
      else if (signedOut(code)) setExpired(true); // noticed within one poll, before more work piles up unsaved
    }
  } finally {
    if (my === session) polling = false;
  }
}

const onWake = () => { if (document.visibilityState === 'visible') void poll(); };
const onActivity = () => { if (Date.now() - lastPoll > ACTIVE_POLL_MS) void poll(); };
const onUnload = (e: BeforeUnloadEvent) => { if (status.pending > 0) { e.preventDefault(); e.returnValue = ''; } };

function stopPolling() {
  if (pollTimer === null) return;
  clearInterval(pollTimer);
  pollTimer = null;
  document.removeEventListener('visibilitychange', onWake);
  window.removeEventListener('focus', onWake);
  window.removeEventListener('online', onWake);
  window.removeEventListener('pointerdown', onActivity, true);
  window.removeEventListener('keydown', onActivity, true);
  window.removeEventListener('beforeunload', onUnload);
}

function startPolling() {
  stopPolling();
  pollTimer = setInterval(onWake, POLL_MS);
  document.addEventListener('visibilitychange', onWake);
  window.addEventListener('focus', onWake);
  window.addEventListener('online', onWake);
  window.addEventListener('pointerdown', onActivity, true);
  window.addEventListener('keydown', onActivity, true);
  window.addEventListener('beforeunload', onUnload);
}

/* ------------------------------ Session control --------------------------- */

/** Make sure the server has every registered collection, adopting whatever it answers. */
async function seedMissing(my: number) {
  for (const name of [...seeds.keys()]) {
    read(name); // builds the sample rows for a collection the server does not have
    const s = sync.get(name);
    if (!s || s.remote) continue;
    await pump(name);
    if (my !== session) return;
    const now = sync.get(name);
    // A collection the server refuses outright stays on this device; it must not lock the user out.
    if (now && !now.remote && !now.localOnly) throw lastError ?? new Error('The server did not respond');
  }
}

/**
 * Sign-out: stop talking to the server and forget every row, so the next user starts clean.
 * Changes still waiting to be sent are lost (useStoreStatus().pending says how many).
 */
export function leaveStore() {
  session++;
  stopPolling();
  for (const s of sync.values()) if (s.timer) clearTimeout(s.timer);
  sync.clear();
  cache.clear();
  mode = 'boot';
  scope = null;
  paused = false;
  polling = false;
  online = true;
  expired = false;
  lastError = null;
  publish();
}

/**
 * Load the shared store after login. The server wins: whatever an older session left in this
 * browser is neither shown nor sent. Collections the server has never seen are created from
 * the sample rows through the seed endpoint, and the server's answer is adopted — so two people
 * signing in at once end up with the same rows. Rejects if the server cannot be reached.
 */
export async function hydrate(only?: string[]): Promise<void> {
  leaveStore();
  const my = session;
  try {
    let remote: Record<string, { rows: StoreRow[]; version: number }>;
    if (only) {
      const got = await Promise.all(only.map(async name => [name, await storeApi.get(name)] as const));
      remote = Object.fromEntries(got.filter(([, c]) => c.exists));
    } else {
      remote = await storeApi.all();
    }
    if (my !== session) return;
    mode = 'server';
    scope = only ? new Set(only) : null;
    // Sample rows read while the answer was on its way must not pass for a synced collection.
    cache.clear();
    for (const [name, c] of Object.entries(remote)) {
      const s = newSync(true);
      sync.set(name, s);
      load(name, s, c.rows, c.version, false);
    }
    // A scoped login cannot create collections: one the server lacks simply reads as empty here.
    if (scope) for (const name of scope) if (!sync.has(name)) { cache.set(name, []); const s = newSync(false); s.localOnly = s.quiet = true; sync.set(name, s); }
    if (!scope) await seedMissing(my);
    if (my !== session) return;
    startPolling();
    publish();
    emit();
  } catch (e) {
    if (my === session) leaveStore();
    throw e;
  }
}

/**
 * Work from this device's copy only (the server could not be reached, or nobody is signed in).
 * Nothing is sent; the next successful hydrate() replaces these rows with the server's.
 */
export function workOffline() {
  leaveStore();
  mode = 'local';
  publish();
  emit();
}

/** Stop the workers and wait for the requests already on the wire. */
async function quiesce() {
  paused = true;
  for (const s of sync.values()) if (s.timer) { clearTimeout(s.timer); s.timer = null; }
  await Promise.all([...sync.values()].map(s => s.run));
}

function resume() {
  paused = false;
  for (const name of [...sync.keys()]) void pump(name);
}

/** The promise still rejects for callers that await it, but ignoring it is not an unhandled rejection. */
const quiet = (p: Promise<void>) => { p.catch(() => { /* reported to awaiting callers */ }); return p; };

async function reset() {
  if (mode !== 'server') {
    wipeMirror();
    cache.clear();
    emit();
    return;
  }
  const my = session;
  await quiesce();
  try {
    await storeApi.wipe();
  } catch (e) {
    if (my === session) resume();
    throw e;
  }
  if (my !== session) return;
  sync.clear();
  cache.clear();
  wipeMirror();
  paused = false;
  try {
    await seedMissing(my);
  } finally {
    if (my === session) { publish(); emit(); }
  }
}

/**
 * Put every sample module back to its starting rows, for everyone: wipes the shared store on the
 * server (admin / owner only) and re-creates each collection from its sample data. Safe to call
 * without awaiting; the returned promise rejects if the server refuses or cannot be reached.
 * Working offline it only restores this device's copy.
 */
export function resetDemoData(): Promise<void> {
  return quiet(reset());
}

async function clear() {
  const names = [...seeds.keys()];
  if (mode !== 'server') {
    for (const name of names) { cache.set(name, []); if (mode === 'local') saveMirror(name, []); }
    emit();
    return;
  }
  const my = session;
  await quiesce();
  try {
    for (const name of names) {
      const res = await storeApi.replace(name, []);
      if (my !== session) return;
      let s = sync.get(name);
      if (!s) sync.set(name, s = newSync(true));
      Object.assign(s, { remote: true, seedRows: null, stale: false, discard: false, localOnly: false, fails: 0 });
      load(name, s, res.rows, res.version, false);
    }
  } finally {
    if (my === session) { resume(); publish(); emit(); }
  }
}

/**
 * Empty every sample module, for everyone, so the company can start with a blank book. The
 * collections stay on the server as empty lists, so the sample rows do not come back. Safe to
 * call without awaiting; the returned promise rejects if the server cannot be reached.
 */
export function clearDemoData(): Promise<void> {
  return quiet(clear());
}

/* ------------------------------- Collections ------------------------------ */

function read<T>(name: string): T[] {
  const hit = cache.get(name);
  if (hit) return hit as T[];
  let rows = mode === 'local' ? (loadMirror(name) as T[] | null) : null;
  if (!rows) {
    rows = sample(name) as T[];
    if (mode === 'local') saveMirror(name, rows);
  }
  cache.set(name, rows);
  if (mode === 'server' && !sync.has(name)) {
    const s = newSync(false, rows as unknown as StoreRow[]);
    sync.set(name, s);
    // Outside this login's scope: never offered to the server.
    if (scope && !scope.has(name)) s.localOnly = s.quiet = true;
    // Registered or first used after hydration: offer the sample rows, keep what the server answers.
    else queueMicrotask(() => void pump(name));
  }
  return rows;
}

function write<T>(name: string, rows: T[]) {
  cache.set(name, rows);
  if (mode !== 'boot') saveMirror(name, rows);
  const s = mode === 'server' ? sync.get(name) : undefined;
  if (s) {
    s.dirty++;
    queueMicrotask(() => void pump(name)); // after the current burst of writes, so they go out together
    publish();
  }
  emit();
}

/** Load the server's copy of one collection again now (after a write made outside this store). */
export function refreshCollection(name: string): Promise<void> {
  const s = sync.get(name);
  if (!s || mode !== 'server' || s.localOnly) return Promise.resolve();
  s.stale = true;
  return pump(name);
}

export interface Row { id: number }

const newKey = () => Math.random().toString(36).slice(2, 10);

export function collection<T extends Row>(name: string, seed: () => T[]) {
  seeds.set(name, seed);
  // Next id is max + 1 over the rows we hold. Two users can pick the same one at the same
  // moment; the worker and load() above notice that and move one of the rows to a free id.
  const nextId = () => maxId(read<T>(name)) + 1;
  const make = (data: Omit<T, 'id'>, id: number) => {
    const row = { ...data, id, [CK]: newKey() };
    if (mode === 'server') sync.get(name)?.mine.set(id, { key: row[CK], at: Infinity });
    return row as unknown as T;
  };
  return {
    all: () => read<T>(name),
    get: (id: number) => read<T>(name).find(r => r.id === id),
    create: (data: Omit<T, 'id'>) => {
      const row = make(data, nextId());
      write(name, [row, ...read<T>(name)]);
      return row;
    },
    createMany: (data: Omit<T, 'id'>[]) => {
      let id = nextId();
      const rows = data.map(d => make(d, id++));
      write(name, [...rows, ...read<T>(name)]);
      return rows;
    },
    update: (id: number, patch: Partial<T>) =>
      write(name, read<T>(name).map(r => (r.id === id ? { ...r, ...patch } : r))),
    remove: (id: number) => write(name, read<T>(name).filter(r => r.id !== id)),
    /** React hook — re-renders whenever any shared collection changes. */
    use: () => useSyncExternalStore(subscribe, () => read<T>(name)),
  };
}

// Editing this file while the dev server runs would swap in an empty store under a signed-in app.
if (import.meta.hot) import.meta.hot.accept(() => window.location.reload());
