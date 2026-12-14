/**
 * Stub CRM roles until hierarchy APIs ship.
 * Presentation + home redirect only; API still uses user_type.
 */

export const CRM_ROLES = [
  'salesperson',
  'sales_manager',
  'sales_team_lead',
  'crm_admin',
] as const;

export type CrmRole = (typeof CRM_ROLES)[number];

export const CRM_ROLE_LABELS: Record<CrmRole, string> = {
  salesperson: 'Salesperson',
  sales_manager: 'Sales manager',
  sales_team_lead: 'Sales team lead',
  crm_admin: 'CRM Admin',
};

/** Map today’s ops user_type onto a CRM desk seat until hierarchy APIs exist. */
export function stubCrmRoleFromUserType(userType: unknown): CrmRole {
  const role = String(userType || '').trim().toLowerCase();
  if (role === 'super_admin' || role === 'admin') return 'crm_admin';
  // CEO and directors are admin-level on this desk, never a salesperson.
  if (isLeadershipUserType(role)) return 'crm_admin';
  if (role === 'sales') return 'salesperson';
  if (role === 'marketing') return 'salesperson';
  return 'salesperson';
}

/** Prefer the seat stored on the account. Cookie preview must not invent a higher seat. */
export function crmRoleFromProfile(userType: unknown, crmRole: unknown): CrmRole {
  if (isLeadershipUserType(userType)) return 'crm_admin';
  if (isCrmRole(crmRole)) return crmRole;
  return stubCrmRoleFromUserType(userType);
}

/** CEO, Director of Sales, Director of Ops: admin-level in the CRM (not super admin). */
export function isLeadershipUserType(userType: unknown): boolean {
  const role = String(userType || '').trim().toLowerCase();
  return role === 'ceo' || role === 'director_sales' || role === 'director_ops';
}

export function isCrmRole(value: unknown): value is CrmRole {
  return typeof value === 'string' && (CRM_ROLES as readonly string[]).includes(value);
}

/** Manager / team lead / CRM Admin seats (not salesperson). */
export function isCrmLeadership(crmRole: unknown): boolean {
  const role = isCrmRole(crmRole) ? crmRole : 'salesperson';
  return role === 'sales_manager' || role === 'sales_team_lead' || role === 'crm_admin';
}

/** After CRM login, land on the role’s home. */
export function crmHomeRoute(crmRole: unknown): string {
  const role = isCrmRole(crmRole) ? crmRole : 'salesperson';
  switch (role) {
    case 'sales_manager':
    case 'sales_team_lead':
    case 'crm_admin':
      return '/crm/dashboard';
    case 'salesperson':
    default:
      return '/crm';
  }
}

export function crmHomeBlurb(crmRole: unknown): string {
  const role = isCrmRole(crmRole) ? crmRole : 'salesperson';
  switch (role) {
    case 'sales_manager':
      return 'Manager desk. Dashboard shows your lines; My Day is your own follow-ups.';
    case 'sales_team_lead':
      return 'Team lead desk. Dashboard shows the team pulse; Team and Projects dig deeper.';
    case 'crm_admin':
      return 'CRM Admin desk. Dashboard is the whole-desk view; Settings holds roles and templates.';
    case 'salesperson':
    default:
      return 'Your My Day. Call and WhatsApp use your phone. No Outpero on this desk.';
  }
}

/** Nav items each seat sees. No HR / payments on this desk. */
export type CrmNavKey =
  | 'dashboard'
  | 'my_day'
  | 'leads'
  | 'pipeline'
  | 'team'
  | 'projects'
  | 'settings';

export function crmNavKeysForRole(crmRole: unknown): CrmNavKey[] {
  const role = isCrmRole(crmRole) ? crmRole : 'salesperson';
  switch (role) {
    case 'salesperson':
      return ['my_day', 'leads', 'pipeline'];
    case 'sales_manager':
      return ['dashboard', 'my_day', 'leads', 'pipeline', 'team', 'projects'];
    case 'sales_team_lead':
      return ['dashboard', 'my_day', 'leads', 'pipeline', 'team', 'projects'];
    case 'crm_admin':
      return ['dashboard', 'my_day', 'leads', 'pipeline', 'team', 'projects', 'settings'];
    default:
      return ['my_day', 'leads', 'pipeline'];
  }
}

/** Short sidebar / dock hints (role-aware where it matters). */
export function crmNavHint(key: CrmNavKey, crmRole: unknown): string {
  const role = isCrmRole(crmRole) ? crmRole : 'salesperson';
  if (key === 'leads') {
    return role === 'salesperson' ? 'My list' : 'Desk list';
  }
  if (key === 'dashboard') {
    if (role === 'crm_admin') return 'Whole desk';
    if (role === 'sales_manager') return 'Your lines';
    return 'Team pulse';
  }
  const defaults: Record<CrmNavKey, string> = {
    dashboard: 'Team pulse',
    my_day: "Today's work",
    leads: 'My list',
    pipeline: 'By stage',
    team: 'People',
    projects: 'Mandates',
    settings: 'CRM Admin',
  };
  return defaults[key];
}
