import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import Cookies from 'js-cookie';
import {
  CRM_ROLE_LABELS,
  CRM_ROLES,
  crmHomeRoute,
  isCrmRole,
  stubCrmRoleFromUserType,
  type CrmRole,
} from './crmRoles';
import { SAMPLE_PEOPLE, SAMPLE_PROJECTS, projectName } from './crmSampleOrg';

function currentCrmRole(): CrmRole {
  const stored = Cookies.get('crm_role');
  if (isCrmRole(stored)) return stored;
  return stubCrmRoleFromUserType(Cookies.get('user_type'));
}

type SettingsSection =
  | 'roles'
  | 'people'
  | 'actions'
  | 'templates'
  | 'lost'
  | 'targets';

const NAV: { id: SettingsSection; label: string; hint: string }[] = [
  { id: 'roles', label: 'Roles & visibility', hint: 'Seats and what each seat can see' },
  { id: 'people', label: 'People & access', hint: 'Reports-to and project grants' },
  { id: 'actions', label: 'Leadership actions', hint: 'Assign, clear owner, grant project' },
  { id: 'templates', label: 'WhatsApp templates', hint: 'Desk campaign keys' },
  { id: 'lost', label: 'Lost reasons', hint: 'Locked list for Booked / Lost' },
  { id: 'targets', label: 'Team targets', hint: 'Calls, visits, bookings (sample)' },
];

const ROLE_WALL: { role: CrmRole; sees: string }[] = [
  {
    role: 'salesperson',
    sees: 'Own leads only. No Team, Projects hub, or peer books.',
  },
  {
    role: 'sales_manager',
    sees: 'Own work plus people who report to them. Cannot open another manager line.',
  },
  {
    role: 'sales_team_lead',
    sees: 'Org on allowed projects. Can open people and Projects hub.',
  },
  {
    role: 'crm_admin',
    sees: 'Same org view for sales settings, roles, and templates. Not ops Users / HR / payments.',
  },
];

const REPORTS_TO = [
  { person: 'Priya', reportsTo: 'Sales manager (sample line)' },
  { person: 'Arjun', reportsTo: 'Sales manager (sample line)' },
  { person: 'Neha', reportsTo: 'Sales manager (sample line)' },
  { person: 'Karan', reportsTo: 'Sales manager (sample line)' },
  { person: 'Meera', reportsTo: 'Sales manager (sample line)' },
  { person: 'Sales manager', reportsTo: 'Sales team lead (sample)' },
  { person: 'Sales team lead', reportsTo: 'CRM Admin' },
];

const TEMPLATES = [
  { key: 'ack_coaching', label: 'Coaching received', status: 'Live' as const },
  { key: 'ack_consulting', label: 'Consulting received', status: 'Pending' as const },
  { key: 'nurture_1', label: 'Nurture soft 1', status: 'Draft' as const },
  { key: 'nurture_2', label: 'Nurture soft 2', status: 'Draft' as const },
];

const LOST_REASONS = [
  'Budget',
  'Price',
  'Location',
  'Project not suitable',
  'Bought elsewhere',
  'No response',
  'Not interested',
  'Duplicate',
  'Future requirement',
  'Other',
];

const TEAM_TARGETS = [
  { label: 'Calls', target: 420, actual: 368, unit: 'week' },
  { label: 'Connects', target: 180, actual: 151, unit: 'week' },
  { label: 'Site visits', target: 24, actual: 19, unit: 'week' },
  { label: 'Bookings', target: 6, actual: 4, unit: 'month' },
];

const LEADERSHIP_MOVES = [
  {
    title: 'Grant project access',
    detail: 'Choose which mandates a person may work.',
    action: 'Grant project (later)',
  },
  {
    title: 'Assign or reassign a lead',
    detail: 'Move ownership, including taking a lead yourself.',
    action: 'Assign lead (later)',
  },
  {
    title: 'Clear owner',
    detail: 'Send the lead back to the unassigned pool.',
    action: 'Clear owner (later)',
  },
  {
    title: 'Set CRM role & reports-to',
    detail: 'Seat and hierarchy. Live wiring comes later.',
    action: 'Edit role (later)',
  },
];

function pct(actual: number, target: number) {
  if (!target) return 0;
  return Math.min(100, Math.round((actual / target) * 100));
}

/**
 * CRM Admin Settings: category rail + preference panels (settings-page pattern).
 * Sample / stub until hierarchy APIs. Not ops Users.
 */
const CrmSettings: React.FC = () => {
  const crmRole = currentCrmRole();
  const home = crmHomeRoute(crmRole);
  const homeLabel = home.includes('dashboard') ? 'Dashboard' : 'My Day';
  const [section, setSection] = useState<SettingsSection>('roles');

  if (crmRole !== 'crm_admin') {
    return <Navigate to={home} replace />;
  }

  const salesPeople = SAMPLE_PEOPLE.filter((p) => p.role === 'salesperson');
  const active = NAV.find((n) => n.id === section) ?? NAV[0];

  return (
    <div className="crm-page crm-page--wide">
      <nav className="crm-crumbs" aria-label="Breadcrumb">
        <Link to={home}>{homeLabel}</Link>
        <span className="crm-crumbs__sep" aria-hidden="true">
          /
        </span>
        <span className="crm-crumbs__current">Settings</span>
      </nav>

      <header className="crm-settings-hero">
        <div>
          <p className="crm-kicker">CRM Admin</p>
          <h1 className="crm-title">Settings</h1>
          <p className="crm-sub">
            Configure the sales desk. Ops People and HR stay at /users. Live hierarchy comes later.
          </p>
        </div>
      </header>

      <div className="crm-settings-shell">
        <nav className="crm-settings-nav" aria-label="Settings categories">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`crm-settings-nav__item${section === item.id ? ' is-active' : ''}`}
              aria-current={section === item.id ? 'page' : undefined}
              onClick={() => setSection(item.id)}
            >
              <span className="crm-settings-nav__label">{item.label}</span>
              <span className="crm-settings-nav__hint">{item.hint}</span>
            </button>
          ))}
        </nav>

        <div className="crm-settings-panel" role="region" aria-labelledby="crm-settings-panel-title">
          <header className="crm-settings-panel__head">
            <h2 id="crm-settings-panel-title">{active.label}</h2>
            <p>{active.hint}</p>
          </header>

          {section === 'roles' && (
            <div className="crm-settings-panel__body">
              <p className="crm-settings-callout">
                Visibility rolls up. Never sideways. Ops create the staff login; CRM Admin sets the
                desk seat.
              </p>
              <ul className="crm-pref-list">
                {ROLE_WALL.map((row) => (
                  <li key={row.role} className="crm-pref">
                    <div className="crm-pref__copy">
                      <strong>{CRM_ROLE_LABELS[row.role]}</strong>
                      <span>{row.sees}</span>
                    </div>
                    <span className="crm-pref__value">Seat</span>
                  </li>
                ))}
              </ul>
              <div className="crm-pref-footer">
                <span className="crm-pref-footer__label">Seats on this desk</span>
                <ul className="crm-admin-chips">
                  {CRM_ROLES.map((role) => (
                    <li key={role}>
                      <span className="crm-admin-chip">{CRM_ROLE_LABELS[role]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {section === 'people' && (
            <div className="crm-settings-panel__body">
              <h3 className="crm-settings-group">Reports-to</h3>
              <p className="crm-settings-group__hint">Preview hierarchy until live roles ship.</p>
              <ul className="crm-pref-list">
                {REPORTS_TO.map((row) => (
                  <li key={row.person} className="crm-pref">
                    <div className="crm-pref__copy">
                      <strong>{row.person}</strong>
                      <span>Reports to</span>
                    </div>
                    <select className="crm-pref__control" disabled value={row.reportsTo} aria-label={`${row.person} reports to`}>
                      <option>{row.reportsTo}</option>
                    </select>
                  </li>
                ))}
              </ul>

              <h3 className="crm-settings-group">Project access</h3>
              <p className="crm-settings-group__hint">
                Which mandates each person may work. Hub: {SAMPLE_PROJECTS.map((p) => p.name).join(', ')}.
              </p>
              <ul className="crm-pref-list">
                {salesPeople.map((person) => (
                  <li key={person.id} className="crm-pref">
                    <div className="crm-pref__copy">
                      <strong>{person.name}</strong>
                      <span>{person.projects.map((id) => projectName(id)).join(' · ')}</span>
                    </div>
                    <Link to={`/crm/team/${person.id}`} className="crm-btn crm-btn--soft crm-btn--sm">
                      Open person
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {section === 'actions' && (
            <div className="crm-settings-panel__body">
              <p className="crm-settings-callout">
                Stub controls for CRM Admin / team lead. Buttons stay off until APIs wire.
              </p>
              <ul className="crm-pref-list">
                {LEADERSHIP_MOVES.map((row) => (
                  <li key={row.title} className="crm-pref">
                    <div className="crm-pref__copy">
                      <strong>{row.title}</strong>
                      <span>{row.detail}</span>
                    </div>
                    <button type="button" className="crm-btn crm-btn--soft crm-btn--sm" disabled>
                      {row.action}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {section === 'templates' && (
            <div className="crm-settings-panel__body">
              <ul className="crm-pref-list">
                {TEMPLATES.map((row) => (
                  <li key={row.key} className="crm-pref">
                    <div className="crm-pref__copy">
                      <strong>{row.label}</strong>
                      <span className="crm-pref__key">{row.key}</span>
                    </div>
                    <span
                      className={`crm-admin-status${
                        row.status === 'Live'
                          ? ' is-live'
                          : row.status === 'Pending'
                            ? ' is-pending'
                            : ''
                      }`}
                    >
                      {row.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {section === 'lost' && (
            <div className="crm-settings-panel__body">
              <p className="crm-settings-callout">
                Locked list for Booked / Lost. Sales pick from these reasons only.
              </p>
              <ul className="crm-admin-chips crm-admin-chips--wrap">
                {LOST_REASONS.map((reason) => (
                  <li key={reason}>
                    <span className="crm-admin-chip crm-admin-chip--muted">{reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {section === 'targets' && (
            <div className="crm-settings-panel__body">
              <p className="crm-settings-callout">Sample preview. Live targets Day 107.</p>
              <ul className="crm-pref-list">
                {TEAM_TARGETS.map((row) => {
                  const p = pct(row.actual, row.target);
                  return (
                    <li key={row.label} className="crm-pref crm-pref--stack">
                      <div className="crm-pref__row">
                        <div className="crm-pref__copy">
                          <strong>
                            {row.label}
                            <span className="crm-pref__unit"> · {row.unit}</span>
                          </strong>
                          <span>
                            {row.actual} / {row.target} ({p}%)
                          </span>
                        </div>
                        <input
                          className="crm-pref__control crm-pref__control--num"
                          type="number"
                          disabled
                          value={row.target}
                          aria-label={`${row.label} target`}
                        />
                      </div>
                      <div className="crm-bullet__track" aria-hidden="true">
                        <div
                          className={`crm-bullet__fill${
                            p >= 85 ? ' is-good' : p < 55 ? ' is-low' : ''
                          }`}
                          style={{ width: `${p}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>

      <p className="crm-admin-foot">
        Preview settings only. Assign, reports-to, and targets wire with live APIs.
      </p>
    </div>
  );
};

export default CrmSettings;
