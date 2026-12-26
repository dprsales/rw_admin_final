import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getCareerRoleOptions } from '../api/services';
import type { CrmRole } from '../crm/crmRoles';
import type { UserRole } from './roles';

/** A job title, and the access it starts with. Whoever adds the person can change the access. */
export type JobRole = { title: string; group: string; usertype: UserRole; crmRole?: CrmRole };

/** Titles that are never advertised on the careers page but are real seats here. */
const OWN_ROLES: JobRole[] = [
  { title: 'Sales Team Lead', group: 'Sales', usertype: 'sales', crmRole: 'sales_team_lead' },
  { title: 'CRM Admin', group: 'Sales', usertype: 'sales', crmRole: 'crm_admin' },
  { title: 'CEO', group: 'Leadership', usertype: 'ceo' },
  { title: 'Director of Sales', group: 'Leadership', usertype: 'director_sales' },
  { title: 'Director of Ops', group: 'Leadership', usertype: 'director_ops' },
];

const GROUPS = ['Sales', 'Marketing', 'Human resources', 'Accounts', 'Operations', 'Leadership', 'Other'];

/**
 * Starting access from a job title. Assistants, sourcing and closing roles work their own leads;
 * sales managers and channel heads see their team; general managers and vice presidents see
 * everyone on their projects. Nothing here ever gives admin, CEO or CRM Admin.
 */
export function roleFromTitle(title: string, category = ''): JobRole {
  const t = title.toLowerCase();
  const cat = category.toLowerCase();
  const sales = cat === 'sales' || (!cat && /\bsales\b|sourcing|channel partner|general manager|vice president/.test(t)) || /guest relations/.test(t);
  if (sales) {
    const crmRole: CrmRole = /general manager|vice president|\bvp\b|head of sales|team lead/.test(t)
      ? 'sales_team_lead'
      : /\bhead\b/.test(t) || (/sales manager/.test(t) && !/asst|assistant|closing|sourcing/.test(t))
        ? 'sales_manager'
        : 'salesperson';
    return { title, group: 'Sales', usertype: 'sales', crmRole };
  }
  if (/human resources|\bhr\b|\bchro\b|people and culture/.test(t)) return { title, group: 'Human resources', usertype: 'hr' };
  if (/account(s|ant)?\b|finance/.test(t) && !/brand/.test(t)) return { title, group: 'Accounts', usertype: 'account' };
  if (/marketing|brand|social media|content strateg|seo/.test(t)) return { title, group: 'Marketing', usertype: 'marketing' };
  const group = cat === 'marketing' ? 'Marketing' : cat === 'operations' ? 'Operations' : 'Other';
  return { title, group, usertype: 'employee' };
}

/** "Head of Sales – Luxury" and "head of sales - luxury" are one role. */
export const roleKey = (title: string) => title.toLowerCase().replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();

/** Every role on the careers page plus our own, grouped. Still works if the careers list cannot load. */
export function useJobRoles(): { roles: JobRole[]; loading: boolean } {
  const { data, isPending } = useQuery({
    queryKey: ['career-role-options'],
    queryFn: getCareerRoleOptions,
    staleTime: 10 * 60_000,
  });
  const roles = useMemo(() => {
    const seen = new Set<string>();
    return [...OWN_ROLES, ...(data || []).map((r) => roleFromTitle(r.title.trim(), r.source === 'jobs' ? '' : r.category))]
      .filter((r) => !seen.has(roleKey(r.title)) && Boolean(seen.add(roleKey(r.title))))
      .sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || a.title.localeCompare(b.title));
  }, [data]);
  return { roles, loading: isPending };
}
