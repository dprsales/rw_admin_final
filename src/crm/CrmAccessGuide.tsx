import React from 'react';
import { CRM_ROLE_LABELS, CRM_ROLES, type CrmRole } from './crmRoles';
import { useJobRoles } from '../utils/jobRoles';

type Level = { sees: string; does: string; opens: string };

const LEVELS: Record<CrmRole, Level> = {
  salesperson: {
    sees: 'Only leads assigned to them',
    does: 'Log calls, add notes, move stages, add a lead. Cannot assign leads.',
    opens: 'My Day, Leads, Pipeline',
  },
  sales_manager: {
    sees: 'Their own leads, and leads of people who report to them',
    does: 'Everything a salesperson does, for the whole team. Can assign inside the team.',
    opens: 'Dashboard, My Day, Leads, Pipeline, Team, Projects',
  },
  sales_team_lead: {
    sees: 'Everyone’s leads on their projects, and leads with no owner yet',
    does: 'Works any of those leads. Can assign to any salesperson on the project.',
    opens: 'Dashboard, My Day, Leads, Pipeline, Team, Projects',
  },
  crm_admin: {
    sees: 'Everyone’s leads on their projects, and leads with no owner yet',
    does: 'Same as team lead. In Settings, also changes a person’s access level, manager and projects.',
    opens: 'Every screen, with Settings',
  },
};

const OFFICE: ({ name: string } & Level)[] = [
  {
    name: 'Marketing logins',
    sees: 'Their own leads, and leads with no owner yet, at any access level. The marketing head also sees the marketing team’s leads.',
    does: 'Works website and campaign leads until a salesperson takes them. Cannot assign leads.',
    opens: 'The screens picked for them',
  },
  {
    name: 'CEO, directors, admins',
    sees: 'Every lead on every project',
    does: 'Works and assigns any lead. Changes access levels, managers and projects in Settings.',
    opens: 'Every screen, with Settings',
  },
  {
    name: 'Super admin',
    sees: 'Every lead on every project',
    does: 'All of the above. Only a super admin adds people, sets job roles, View only and passwords, or stops a sign-in.',
    opens: 'Every screen, with Settings and Change log',
  },
];

const Rows: React.FC<{ level: Level; jobs?: string[] }> = ({ level, jobs }) => (
  <dd>
    <ul className="crm-levels__rows">
      <li><b>Sees</b><span>{level.sees}</span></li>
      <li><b>Can do</b><span>{level.does}</span></li>
      <li><b>Opens</b><span>{level.opens}</span></li>
      {jobs?.length ? <li><b>Job roles</b><span>{jobs.join(', ')}</span></li> : null}
    </ul>
  </dd>
);

/** Settings, Access levels: what every level gets by default, and which job roles start there. */
export const AccessGuide: React.FC = () => {
  const { roles } = useJobRoles();
  return (
    <dl className="crm-seats crm-levels">
      {CRM_ROLES.map((role) => (
        <div key={role}>
          <dt>{CRM_ROLE_LABELS[role]}</dt>
          <Rows level={LEVELS[role]} jobs={roles.filter((r) => r.crmRole === role).map((r) => r.title)} />
        </div>
      ))}
      {OFFICE.map((o) => (
        <div key={o.name}>
          <dt>{o.name}</dt>
          <Rows level={o} />
        </div>
      ))}
    </dl>
  );
};

/** What the choices on the form add up to, in one or two plain sentences. */
export function accessSummary(o: { role: CrmRole; projects: string[]; canEdit: boolean; boss: string; marketing?: boolean }): string {
  const where = !o.projects.length
    ? 'on any project'
    : o.projects.length <= 2
      ? `on ${o.projects.join(' and ')}, or with no project yet`
      : `on ${o.projects.length} projects, or with no project yet`;
  const act = o.canEdit ? 'see and work' : 'see, but not change,';
  if (o.marketing) {
    return `They ${act} their own leads and leads with no owner ${where}. Never a salesperson’s leads, at any access level.`;
  }
  if (o.role === 'salesperson') {
    return `They ${act} only leads assigned to them ${where}. A lead reaches them when someone assigns it.${
      o.boss ? ` ${o.boss} sees their leads too.` : ''
    }`;
  }
  if (o.role === 'sales_manager') {
    return `They ${act} their own and their team’s leads ${where}. The team is everyone whose Reports to is set to them.`;
  }
  return `They ${act} everyone’s leads ${where}, with or without an owner.${
    o.role === 'crm_admin' ? ' They can also manage people in Settings.' : ''
  }`;
}
