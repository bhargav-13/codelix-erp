/**
 * Shared document store (/api/v1/store): named collections of JSON rows that every
 * signed-in user of the company reads and writes. src/app/data/demoStore.ts builds
 * the synchronous collection() API the pages use on top of these calls.
 */
import { apiClient } from './client';

/** One row of a collection: any JSON object with an integer id. */
export interface StoreRow { id: number; [key: string]: unknown }
export interface StoreCollection { version: number; rows: StoreRow[] }
export interface StoreCollectionState extends StoreCollection { exists: boolean }

const BASE = '/api/v1/store';
const at = (name: string) => `${BASE}/${encodeURIComponent(name)}`;
const WAIT = { timeout: 30_000 };

const collectionOf = (d: Partial<StoreCollection> | null | undefined): StoreCollection => ({
  version: Number(d?.version) || 0,
  rows: Array.isArray(d?.rows) ? d.rows : [],
});

export const storeApi = {
  /** Every collection, rows in display order (newest first). */
  all: async (): Promise<Record<string, StoreCollection>> => {
    const { data } = await apiClient.get<{ collections?: Record<string, Partial<StoreCollection>> }>(BASE, WAIT);
    return Object.fromEntries(Object.entries(data?.collections ?? {}).map(([name, c]) => [name, collectionOf(c)]));
  },

  /** Current version of each collection: cheap, used to notice other users' changes. */
  versions: async (): Promise<Record<string, number>> =>
    (await apiClient.get<Record<string, number>>(`${BASE}/versions`, WAIT)).data ?? {},

  get: async (name: string): Promise<StoreCollectionState> => {
    const { data } = await apiClient.get<Partial<StoreCollectionState>>(at(name), WAIT);
    return { exists: !!data?.exists, ...collectionOf(data) };
  },

  /** Creates the collection with these rows only if it does not exist yet; always answers with the server's copy. */
  seed: async (name: string, rows: StoreRow[]): Promise<StoreCollection> =>
    collectionOf((await apiClient.post<Partial<StoreCollection>>(`${at(name)}/seed`, { rows }, WAIT)).data),

  /** Replaces the whole collection. */
  replace: async (name: string, rows: StoreRow[]): Promise<StoreCollection> =>
    collectionOf((await apiClient.put<Partial<StoreCollection>>(at(name), { rows }, WAIT)).data),

  /** Inserts / updates and removes rows in one transaction; answers with the collection's new version. */
  changes: async (name: string, upsert: StoreRow[], remove: number[]): Promise<number> =>
    Number((await apiClient.post<{ version?: number }>(`${at(name)}/changes`, { upsert, remove }, WAIT)).data?.version) || 0,

  /** Deletes every collection (admin / owner only). */
  wipe: async (): Promise<void> => { await apiClient.delete(BASE, WAIT); },
};

/** HTTP status of a failed store call; 0 when the server did not answer at all. */
export const storeErrorStatus = (e: unknown): number =>
  (e as { response?: { status?: number } } | null)?.response?.status ?? 0;
