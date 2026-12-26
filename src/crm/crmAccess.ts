import Cookies from 'js-cookie';
import { menuAccessFromCookie, menuWriteAccessFromCookie, roleSatisfies } from '../utils/roles';
import {
  crmNavKeysForRole,
  isCrmRole,
  isLeadershipUserType,
  stubCrmRoleFromUserType,
  type CrmNavKey,
  type CrmRole,
} from './crmRoles';

/**
 * Per-screen Sales CRM access from People and access (Read only or Both).
 * - Super admin, admin, CEO and directors on role defaults: every screen, Both.
 * - Others on role defaults: the screens of their CRM seat, Both.
 * - Custom screens with inner CRM ticks: exactly those screens, Read or Both each.
 * - Custom screens with only the desk entry ticked: their CRM seat's screens, at the
 *   desk entry's level (older saved access).
 * The API enforces the same rule; this only decides what the desk shows.
 */

export const CRM_SCREEN_ROUTE: Record<CrmNavKey, string> = {
  my_day: '/crm',
  dashboard: '/crm/dashboard',
  leads: '/crm/leads',
  pipeline: '/crm/pipeline',
  team: '/crm/team',
  projects: '/crm/projects',
  settings: '/crm/settings',
};

const ALL_KEYS = Object.keys(CRM_SCREEN_ROUTE) as CrmNavKey[];
const ORDER: CrmNavKey[] = ['dashboard', 'my_day', 'leads', 'pipeline', 'team', 'projects', 'settings'];

export type CrmScreenLevel = { read: boolean; write: boolean };
export type CrmAccessMap = Record<CrmNavKey, CrmScreenLevel>;

export function currentCrmSeat(): CrmRole {
  const userType = Cookies.get('user_type');
  if (isLeadershipUserType(userType)) return 'crm_admin';
  const stored = Cookies.get('crm_role');
  if (isCrmRole(stored)) return stored;
  return stubCrmRoleFromUserType(userType);
}

/** The change log is super admin only; it is never a tick in People and access. */
export const isSuperAdmin = () => Cookies.get('user_type') === 'super_admin';

function isAdminLevel(userType: unknown): boolean {
  return roleSatisfies(userType, 'admin') || isLeadershipUserType(userType);
}

export function crmAccessMap(): CrmAccessMap {
  const userType = Cookies.get('user_type');
  const menus = menuAccessFromCookie(Cookies.get('menu_access'));
  const writes = menuWriteAccessFromCookie(Cookies.get('menu_write_access'));
  const seat = currentCrmSeat();
  const map = Object.fromEntries(ALL_KEYS.map((k) => [k, { read: false, write: false }])) as CrmAccessMap;

  const grant = (keys: CrmNavKey[], write: boolean) => {
    for (const k of keys) map[k] = { read: true, write };
  };

  if (roleSatisfies(userType, 'super_admin')) {
    grant(ALL_KEYS, true);
    return map;
  }

  if (!Array.isArray(menus)) {
    grant(isAdminLevel(userType) ? ALL_KEYS : crmNavKeysForRole(seat), true);
    return map;
  }

  if (!menus.includes('/crm')) return map;

  const picks = menus.some((m) => m.startsWith('/crm/'));
  if (!picks) {
    const write = Array.isArray(writes)
      ? writes.includes('/crm')
      : userType !== 'ceo' || isLeadershipUserType(userType);
    grant(isAdminLevel(userType) ? ALL_KEYS : crmNavKeysForRole(seat), write);
    return map;
  }

  for (const key of ALL_KEYS) {
    const route = CRM_SCREEN_ROUTE[key];
    if (!menus.includes(route)) continue;
    map[key] = { read: true, write: Array.isArray(writes) ? writes.includes(route) : true };
  }
  return map;
}

/** Screens this person may open, in sidebar order. */
export function crmVisibleKeys(map: CrmAccessMap = crmAccessMap()): CrmNavKey[] {
  return ORDER.filter((k) => map[k].read);
}

/** Screens a super admin can switch off for one person. My Day and Leads always stay on. */
export const optionalScreens = (role: CrmRole): CrmNavKey[] =>
  crmNavKeysForRole(role).filter((k) => k !== 'my_day' && k !== 'leads');

/** Which CRM screen a desk path belongs to (lead page counts as Leads). */
export function crmKeyForPath(pathname: string): CrmNavKey | null {
  const path = pathname.replace(/\/+$/, '') || '/crm';
  if (path === '/crm') return 'my_day';
  const hit = ALL_KEYS.find((k) => k !== 'my_day' && (path === CRM_SCREEN_ROUTE[k] || path.startsWith(`${CRM_SCREEN_ROUTE[k]}/`)));
  if (hit) return hit;
  // People and project detail pages sit under Team and Projects.
  if (path.startsWith('/crm/people') || path.startsWith('/crm/person')) return 'team';
  if (path.startsWith('/crm/project')) return 'projects';
  return null;
}

/** Can this person save on the given CRM screen? */
export function crmCanWrite(key: CrmNavKey): boolean {
  return crmAccessMap()[key].write;
}
