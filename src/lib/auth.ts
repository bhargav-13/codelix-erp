export type UserRole = 'ROLE_ADMIN' | 'ROLE_OWNER' | 'ROLE_GROUND_FLOOR' | 'ROLE_FIRST_FLOOR' | 'ROLE_ATTENDANCE' | 'ROLE_USER';

function decodeJwtPayload(token: string): any {
  try {
    const payload = token.split('.')[1];
    return JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
  } catch {
    return null;
  }
}

/** Roles carried by a token: the server sends them as strings or as { authority } objects. */
export function rolesOf(token: string | null | undefined): UserRole[] {
  if (!token) return [];
  const roles = decodeJwtPayload(token)?.roles;
  if (!Array.isArray(roles)) return [];
  return roles.map(r => (typeof r === 'string' ? r : r?.authority)).filter(Boolean) as UserRole[];
}

export function getUserRoles(): UserRole[] {
  return rolesOf(localStorage.getItem('accessToken'));
}

export function isOwner(): boolean {
  return getUserRoles().includes('ROLE_OWNER');
}

/** A login made only for the attendance app: the server refuses it everything else. */
export function isAttendanceOnly(): boolean {
  return getUserRoles().includes('ROLE_ATTENDANCE');
}

export const canManage = (roles: UserRole[]) => roles.includes('ROLE_ADMIN') || roles.includes('ROLE_OWNER');
