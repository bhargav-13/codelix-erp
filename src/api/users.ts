/**
 * Logins of this company (/api/v1/users). Every call needs a signed-in Admin or Owner; the
 * server answers 403 to anyone else, and keeps a few actions for Owners only (anything that
 * touches an Owner login). Passwords only ever travel to the server: it never sends one back.
 */
import { apiClient } from './client';

/** Role names exactly as the server reads and writes them. */
export type UserGroup = 'Admin' | 'Owner' | 'Ground Floor' | 'First Floor' | 'Attendance';

export interface AppUser {
  id: number;
  /** What the person types as "Username" on the sign-in screen. */
  email: string;
  userGroup: UserGroup;
  /** A login that is switched off cannot sign in. */
  enabled: boolean;
}

/** The server refuses a shorter password ("Password must be at least 6 characters"). */
export const PASSWORD_MIN = 6;
/** Passwords are stored with bcrypt, which reads at most 72 bytes. */
export const PASSWORD_MAX_BYTES = 72;

const BASE = '/api/v1/users';
const WAIT = { timeout: 30_000 };
const PAGE_SIZE = 200;
const MAX_PAGES = 25;

type RawUser = { id?: number; email?: string; userGroup?: string; enabled?: boolean };
type RawPage = { data?: RawUser[]; last?: boolean };

const GROUPS: UserGroup[] = ['Admin', 'Owner', 'Ground Floor', 'First Floor', 'Attendance'];
/** Accepts "Ground Floor" as well as "GROUND_FLOOR"; a role this screen does not know is kept as sent. */
const groupOf = (raw: unknown): UserGroup => {
  const text = String(raw ?? '');
  const key = text.replace(/_/g, ' ').toLowerCase();
  return GROUPS.find(g => g.toLowerCase() === key) ?? (text as UserGroup);
};

const userOf = (d: RawUser | null | undefined): AppUser => ({
  id: Number(d?.id) || 0,
  email: String(d?.email ?? ''),
  userGroup: groupOf(d?.userGroup),
  enabled: d?.enabled !== false,
});

export const usersApi = {
  /** Every login. The server pages the list, so this reads page after page until the last one. */
  list: async (): Promise<AppUser[]> => {
    const all: AppUser[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      // No sort parameters on purpose: the server's default (newest first) is the safe one.
      const { data } = await apiClient.get<RawPage>(BASE, { ...WAIT, params: { page, size: PAGE_SIZE } });
      const rows = Array.isArray(data?.data) ? data.data : [];
      all.push(...rows.map(userOf));
      if (data?.last !== false || rows.length === 0) break;
    }
    return all;
  },

  /** Adds a login. Only an Owner may add an Owner. */
  register: async (body: { email: string; password: string; userGroup: UserGroup }): Promise<AppUser> =>
    userOf((await apiClient.post<RawUser>(`${BASE}/register`, body, WAIT)).data),

  /** Changes the role. Only an Owner may make someone an Owner or change an Owner's role. */
  updateGroup: async (id: number, userGroup: UserGroup): Promise<AppUser> =>
    userOf((await apiClient.put<RawUser>(`${BASE}/${id}/group`, { userGroup }, WAIT)).data),

  /** Sets a new password. Only an Owner may do this for an Owner. */
  resetPassword: async (id: number, password: string): Promise<void> => {
    await apiClient.put(`${BASE}/${id}/password`, { password }, WAIT);
  },

  /** Switches the login on or off. Your own login and the last Owner cannot be switched off. */
  setEnabled: async (id: number, enabled: boolean): Promise<AppUser> =>
    userOf((await apiClient.put<RawUser>(`${BASE}/${id}/enabled`, { enabled }, WAIT)).data),

  /** Deletes the login for good. Your own login and the last Owner cannot be deleted. */
  remove: async (id: number): Promise<void> => {
    await apiClient.delete(`${BASE}/${id}`, WAIT);
  },
};

type ApiError = { response?: { status?: number; data?: { message?: unknown } } } | null | undefined;

/** HTTP status of a failed call; 0 when the server did not answer at all. */
export const userErrorStatus = (e: unknown): number => (e as ApiError)?.response?.status ?? 0;

/** The reason the server wrote into a failed answer, or '' when it gave none. */
const serverReason = (e: unknown): string => {
  const message = (e as ApiError)?.response?.data?.message;
  return typeof message === 'string' ? message.trim() : '';
};

/**
 * True when the server itself refused a signed-in user ("you may not"): a 403 that carries a reason.
 * This server also answers 403, with no reason, when the sign-in has run out or is missing (it never
 * sends 401 for that), and that case must lead to "sign in again", not to "you are not allowed".
 */
export const userAccessRefused = (e: unknown): boolean => userErrorStatus(e) === 403 && !!serverReason(e);

/**
 * The reason to show for a failed call. The server explains its own refusals in plain words
 * ("User with email … already exists", "You cannot delete your own login"), so 4xx messages are
 * shown as they are; anything else gets `fallback`.
 */
export const userErrorMessage = (e: unknown, fallback: string): string => {
  const status = userErrorStatus(e);
  if (!status) return 'The server did not respond. Check your connection and try again.';
  const reason = serverReason(e);
  if (status === 401 || (status === 403 && !reason)) return 'Your session has expired. Sign in again.';
  if (status >= 400 && status < 500 && reason) return reason;
  return fallback;
};

/** Email of whoever is signed in on this browser (the token's subject), lower-cased; '' if unknown. */
export const currentUserEmail = (): string => {
  try {
    const part = localStorage.getItem('accessToken')?.split('.')[1];
    if (!part) return '';
    const sub = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')))?.sub;
    return typeof sub === 'string' ? sub.toLowerCase() : '';
  } catch {
    return '';
  }
};
