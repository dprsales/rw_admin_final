/**
 * Mirror of the role hierarchy in merchandising_backend/src/auth/roles.constants.ts.
 *
 * This is presentation only: it decides which screens to render, never what the
 * user may do. The backend RolesGuard is the authority and re-checks the role from
 * the verified token on every request, so editing this file cannot grant access.
 */

export const USER_ROLES = [
  'super_admin',
  'admin',
  'ceo',
  'director_ops',
  'director_sales',
  'hr',
  'account',
  'finance',
  'sales',
  'marketing',
  'employee',
  'customer',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

const LADDER_RANK = {
  customer: 0,
  employee: 1,
  admin: 2,
  super_admin: 3,
} as const;

const DEPARTMENT_ROLES = ['hr', 'account', 'finance', 'sales', 'marketing'] as const;

/** Leadership seats: not full admin. Directors inherit their domain APIs in the backend. */
const LEADERSHIP_ROLES = ['ceo', 'director_ops', 'director_sales'] as const;

const LEADERSHIP_ALSO_SATISFIES: Partial<Record<UserRole, readonly UserRole[]>> = {
  director_ops: ['hr', 'ceo'],
  director_sales: ['sales', 'ceo'],
};

type LadderRole = keyof typeof LADDER_RANK;

function isLadderRole(role: string): role is LadderRole {
  return Object.prototype.hasOwnProperty.call(LADDER_RANK, role);
}

function isDepartmentRole(role: string): boolean {
  return (DEPARTMENT_ROLES as readonly string[]).includes(role);
}

function isLeadershipRole(role: string): boolean {
  return (LEADERSHIP_ROLES as readonly string[]).includes(role);
}

/** True when `actualRole` holds at least the privilege of `requiredRole`. Unknown roles fail closed. */
export function roleSatisfies(actualRole: unknown, requiredRole: unknown): boolean {
  if (typeof actualRole !== 'string' || typeof requiredRole !== 'string') {
    return false;
  }
  if (!(USER_ROLES as readonly string[]).includes(actualRole) || !(USER_ROLES as readonly string[]).includes(requiredRole)) {
    return false;
  }
  if (actualRole === requiredRole) {
    return true;
  }

  if (isLadderRole(actualRole) && LADDER_RANK[actualRole] >= LADDER_RANK.admin) {
    if (isLadderRole(requiredRole)) {
      return LADDER_RANK[actualRole] >= LADDER_RANK[requiredRole];
    }
    return isDepartmentRole(requiredRole) || isLeadershipRole(requiredRole);
  }

  if (isDepartmentRole(actualRole)) {
    return isLadderRole(requiredRole) && LADDER_RANK[requiredRole] <= LADDER_RANK.employee;
  }

  if (isLeadershipRole(actualRole)) {
    const also = LEADERSHIP_ALSO_SATISFIES[actualRole as UserRole] || [];
    return also.includes(requiredRole as UserRole);
  }

  if (isLadderRole(actualRole) && isLadderRole(requiredRole)) {
    return LADDER_RANK[actualRole] >= LADDER_RANK[requiredRole];
  }

  return false;
}

/** Convenience check for admin and super admin. */
export const isStaff = (role: unknown): boolean => roleSatisfies(role, 'admin');

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super admin',
  admin: 'Admin',
  ceo: 'CEO',
  director_ops: 'Director of Ops',
  director_sales: 'Director of Sales',
  hr: 'Human resources',
  account: 'Account',
  finance: 'Finance',
  sales: 'Sales',
  marketing: 'Performance marketer',
  employee: 'Employee',
  customer: 'Customer',
};

/**
 * Screens each seat is allowed to open. Admin keeps the whole office except
 * user management, which stays with super admin. One person, one seat.
 * Super admin may override per person via `menuAccess` (cookie / login profile).
 * CEO: command pulse (dashboard + spend). Not Users / Integrations by default.
 * Directors: leadership seats with domain screens (Both by default; custom menus OK).
 */
const WORKSPACES: Partial<Record<UserRole, string[]>> = {
  ceo: ['/dashboard', '/money', '/projections', '/listings', '/crm', '/leads'],
  director_ops: [
    '/dashboard',
    '/money',
    '/projections',
    '/projects',
    '/employees',
    '/applications',
    '/listings',
    '/vendors',
    '/vendor-partners',
    '/crm',
    '/leads',
  ],
  director_sales: [
    '/dashboard',
    '/crm',
    '/leads',
    '/projects',
    '/channel-partners',
  ],
  hr: ['/applications', '/employees', '/vendors', '/vendor-partners'],
  account: ['/payments'],
  finance: ['/payments'],
  sales: ['/crm', '/leads'],
  marketing: ['/service-briefs', '/blogs', '/gallery', '/leads'],
};

/** Admin's default screens. Projection is left out on purpose: super admin gives it by name. */
export const ADMIN_ROUTES = [
  '/dashboard',
  '/money',
  '/projects',
  '/leads',
  '/crm',
  '/applications',
  '/channel-partners',
  '/service-briefs',
  '/vendors',
  '/vendor-partners',
  '/listings',
  '/employees',
  '/payments',
  '/integrations',
  '/blogs',
  '/gallery',
];

/** Admin-panel screens only (not the Sales CRM desk). */
export const ADMIN_MENU_ROUTES = [
  '/dashboard',
  '/money',
  '/projections',
  '/projects',
  '/leads',
  '/applications',
  '/channel-partners',
  '/service-briefs',
  '/vendors',
  '/vendor-partners',
  '/listings',
  '/users',
  '/employees',
  '/payments',
  '/integrations',
  '/blogs',
  '/gallery',
] as const;

/**
 * Sales CRM screens, each Read only or Both. `/crm` = desk entry + My Day.
 * If no inner screen is ticked, the CRM seat decides the inner screens (older access).
 * Keep in step with merchandising_backend user-access.constants.ts.
 */
export const CRM_MENU_ROUTES = [
  '/crm',
  '/crm/dashboard',
  '/crm/leads',
  '/crm/pipeline',
  '/crm/team',
  '/crm/projects',
  '/crm/settings',
] as const;

/** Full catalog a super admin can tick in People and access (includes Users). */
export const STAFF_MENU_ROUTES = [
  ...ADMIN_MENU_ROUTES,
  ...CRM_MENU_ROUTES,
] as const;

export const STAFF_MENU_LABELS: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/money': 'Spend tracker',
  '/projections': 'Projection (company fees)',
  '/projects': 'Projects',
  '/leads': 'Leads (admin)',
  '/crm': 'Sales CRM: desk login + My Day',
  '/crm/dashboard': 'Sales CRM: Dashboard',
  '/crm/leads': 'Sales CRM: Leads + lead page',
  '/crm/pipeline': 'Sales CRM: Pipeline',
  '/crm/team': 'Sales CRM: Team',
  '/crm/projects': 'Sales CRM: Projects',
  '/crm/settings': 'Sales CRM: Settings',
  '/applications': 'Careers',
  '/channel-partners': 'Channel partners',
  '/service-briefs': 'Branding & Marketing',
  '/vendors': 'Vendor list',
  '/vendor-partners': 'Listed vendors',
  '/listings': 'Listings',
  '/users': 'People and access',
  '/employees': 'Employees',
  '/payments': 'Payments',
  '/integrations': 'Integrations',
  '/blogs': 'Blogs',
  '/gallery': 'Gallery',
};

export const USER_DEPARTMENTS = [
  'sales',
  'marketing',
  'hr',
  'accounts',
  'operations',
  'leadership',
  'other',
] as const;

export type UserDepartment = (typeof USER_DEPARTMENTS)[number];

export const DEPARTMENT_LABELS: Record<UserDepartment, string> = {
  sales: 'Sales',
  marketing: 'Marketing',
  hr: 'Human resources',
  accounts: 'Accounts / Finance',
  operations: 'Operations',
  leadership: 'Leadership',
  other: 'Other',
};

export function defaultDepartmentForRole(role: unknown): UserDepartment | '' {
  if (role === 'sales' || role === 'director_sales') return 'sales';
  if (role === 'marketing') return 'marketing';
  if (role === 'hr') return 'hr';
  if (role === 'account' || role === 'finance') return 'accounts';
  if (role === 'director_ops') return 'operations';
  if (role === 'admin' || role === 'super_admin' || role === 'ceo') return 'leadership';
  if (role === 'employee') return 'operations';
  return '';
}

/** Role-default workspace. `null` = every route (super admin). */
export function roleDefaultRoutes(role: unknown): string[] | null {
  if (roleSatisfies(role, 'super_admin')) {
    return null;
  }
  if (roleSatisfies(role, 'admin')) {
    return [...ADMIN_ROUTES];
  }
  if (typeof role === 'string' && WORKSPACES[role as UserRole]) {
    return [...(WORKSPACES[role as UserRole] as string[])];
  }
  return [];
}

/**
 * Effective nav allowlist.
 * - Super admin: always all (`null`)
 * - Custom `menuAccess` array: that list
 * - Else: role defaults
 */
export function allowedRoutes(
  role: unknown,
  menuAccess?: string[] | null,
): string[] | null {
  if (roleSatisfies(role, 'super_admin')) {
    return null;
  }
  if (Array.isArray(menuAccess)) {
    return menuAccess;
  }
  return roleDefaultRoutes(role);
}

/** True for anyone who has a seat in this app. */
export const canEnterApp = (role: unknown, menuAccess?: string[] | null): boolean => {
  const routes = allowedRoutes(role, menuAccess);
  return routes === null || routes.length > 0;
};

export function homeRoute(role: unknown, menuAccess?: string[] | null): string {
  const routes = allowedRoutes(role, menuAccess);
  if (typeof role === 'string' && role === 'ceo') {
    if (routes?.includes('/dashboard')) return '/dashboard';
    if (routes?.includes('/money')) return '/money';
  }
  if (typeof role === 'string' && role === 'director_ops') {
    if (routes?.includes('/dashboard')) return '/dashboard';
    if (routes?.includes('/employees')) return '/employees';
  }
  if (
    typeof role === 'string' &&
    (role === 'sales' || role === 'director_sales') &&
    routes?.includes('/crm')
  ) {
    return '/crm';
  }
  if (typeof role === 'string' && role === 'marketing' && routes?.includes('/service-briefs')) {
    return '/service-briefs';
  }
  if (routes === null || routes.includes('/dashboard')) {
    return '/dashboard';
  }
  if (routes.includes('/money')) {
    return '/money';
  }
  if (routes.includes('/crm')) {
    return '/crm';
  }
  return routes[0] ?? '/login';
}

/** Company-wide history. Same three seats as ACTIVITY_READERS in the API, which decides. */
export const canSeeActivity = (role: unknown): boolean =>
  role === 'super_admin' || role === 'admin' || role === 'ceo';

/** CEO with role defaults (no custom menus): view seat. Custom Write overrides this. */
export function isViewOnlySeat(role: unknown, menuWriteAccess?: string[] | null): boolean {
  if (typeof role !== 'string' || role !== 'ceo') return false;
  if (Array.isArray(menuWriteAccess) && menuWriteAccess.length) return false;
  return true;
}

/** Same cookie parse helper as menu_access. */
export function menuWriteAccessFromCookie(raw: string | undefined | null): string[] | null {
  if (!raw || raw === 'null' || raw === '') return null;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : null;
  } catch {
    return null;
  }
}

/**
 * Can this seat mutate on `path`?
 * Super admin: always. Custom menus: only if listed in menuWriteAccess.
 * Legacy custom (menuAccess set, write list missing): staff write, CEO read.
 * Role defaults: CEO read; others write.
 */
export function canWriteRoute(
  role: unknown,
  path: string,
  menuAccess?: string[] | null,
  menuWriteAccess?: string[] | null,
): boolean {
  if (roleSatisfies(role, 'super_admin')) return true;
  const routes = allowedRoutes(role, menuAccess);
  const matched =
    routes === null
      ? path
      : routes.find((route) => path === route || path.startsWith(`${route}/`));
  if (routes !== null && !matched) return false;
  const menuKey = matched || (routes === null ? path.split('/').slice(0, 2).join('/') || path : '');

  // CEO and directors are leader-level on leads and the sales CRM (same rule as the API).
  const leaderOnCrm =
    (role === 'ceo' || role === 'director_sales' || role === 'director_ops') &&
    (menuKey === '/leads' || menuKey === '/crm' || menuKey.startsWith('/crm/') || menuKey === '/projections');

  if (Array.isArray(menuAccess)) {
    if (Array.isArray(menuWriteAccess)) {
      return menuWriteAccess.some(
        (route) => path === route || path.startsWith(`${route}/`) || menuKey === route,
      );
    }
    return role !== 'ceo' || leaderOnCrm;
  }

  return role !== 'ceo' || leaderOnCrm;
}

/** Default Write set when turning on custom menus for a seat. */
export function defaultWriteRoutesForRole(role: unknown, menus: string[]): string[] {
  if (role === 'ceo') return [];
  if (roleSatisfies(role, 'super_admin') || roleSatisfies(role, 'admin')) {
    return [...menus];
  }
  return [...menus];
}

export function canOpenRoute(
  role: unknown,
  path: string,
  menuAccess?: string[] | null,
): boolean {
  if (path === '/activity') return canSeeActivity(role);
  const routes = allowedRoutes(role, menuAccess);
  if (routes === null) {
    return true;
  }
  return routes.some((route) => path === route || path.startsWith(`${route}/`));
}

/** Read custom menu cookie set at login (JSON array or empty = role defaults). */
export function menuAccessFromCookie(raw: string | undefined | null): string[] | null {
  if (!raw || raw === 'null' || raw === '') return null;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : null;
  } catch {
    return null;
  }
}

export const DESK_ACCESS = ['admin', 'crm'] as const;
export type DeskAccess = (typeof DESK_ACCESS)[number];

export function defaultDeskAccessForRole(role: unknown): DeskAccess[] {
  if (role === 'super_admin' || role === 'admin') return ['admin', 'crm'];
  if (role === 'ceo' || role === 'director_ops') return ['admin', 'crm'];
  if (role === 'sales' || role === 'director_sales' || role === 'marketing') {
    return ['admin', 'crm'];
  }
  if (role === 'hr' || role === 'account' || role === 'finance' || role === 'employee') {
    return ['admin'];
  }
  return [];
}

export function deskAccessFromCookie(raw: string | undefined | null): DeskAccess[] | null {
  if (!raw || raw === 'null' || raw === '') return null;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((v): v is DeskAccess => v === 'admin' || v === 'crm');
  } catch {
    return null;
  }
}

/** Effective desks: custom cookie/list, else role defaults. */
export function effectiveDeskAccess(
  role: unknown,
  deskAccess?: string[] | null,
): DeskAccess[] {
  if (roleSatisfies(role, 'super_admin')) return ['admin', 'crm'];
  if (Array.isArray(deskAccess) && deskAccess.length) {
    return deskAccess.filter((v): v is DeskAccess => v === 'admin' || v === 'crm');
  }
  return defaultDeskAccessForRole(role);
}

export function canOpenDesk(
  role: unknown,
  desk: DeskAccess,
  deskAccess?: string[] | null,
): boolean {
  return effectiveDeskAccess(role, deskAccess).includes(desk);
}
