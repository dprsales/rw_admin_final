import React from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import Cookies from 'js-cookie';
import {
  CRM_ROLE_LABELS,
  crmHomeRoute,
  isCrmLeadership,
  isCrmRole,
  stubCrmRoleFromUserType,
  type CrmRole,
  isLeadershipUserType,
} from './crmRoles';
import { personName, sampleProject } from './crmSampleOrg';
import CrmEmpty from './CrmEmpty';

function currentCrmRole(): CrmRole {
  if (isLeadershipUserType(Cookies.get('user_type'))) return 'crm_admin';
  const stored = Cookies.get('crm_role');
  if (isCrmRole(stored)) return stored;
  return stubCrmRoleFromUserType(Cookies.get('user_type'));
}

/** Project detail (people, stages, recent, unassigned). Salesperson never lands here. */
const CrmProjectDetail: React.FC = () => {
  const { projectId } = useParams();
  const crmRole = currentCrmRole();
  const home = crmHomeRoute(crmRole);
  const homeLabel = home.includes('dashboard') ? 'Dashboard' : 'My Day';
  const project = sampleProject(projectId);

  // Screen access (People and access, or CRM seat) is checked by the CRM shell.

  if (!project) {
    return (
      <div className="crm-page crm-page--narrow">
        <nav className="crm-crumbs" aria-label="Breadcrumb">
          <Link to="/crm/projects">Projects</Link>
          <span className="crm-crumbs__sep" aria-hidden="true">
            /
          </span>
          <span className="crm-crumbs__current">Not found</span>
        </nav>
        <CrmEmpty
          title="Project not in sample"
          hint="That id is not on the stub project list. Open Projects and pick a card."
          actionTo="/crm/projects"
          actionLabel="Back to Projects"
        />
      </div>
    );
  }

  return (
    <div className="crm-page crm-page--wide">
      <nav className="crm-crumbs" aria-label="Breadcrumb">
        <Link to={home}>{homeLabel}</Link>
        <span className="crm-crumbs__sep" aria-hidden="true">
          /
        </span>
        <Link to="/crm/projects">Projects</Link>
        <span className="crm-crumbs__sep" aria-hidden="true">
          /
        </span>
        <span className="crm-crumbs__current">{project.name}</span>
      </nav>

      <div className="crm-hero">
        <div>
          <p className="crm-kicker">Project · {CRM_ROLE_LABELS[crmRole]}</p>
          <h1 className="crm-title">{project.name}</h1>
          <p className="crm-sub">
            Preview mandate home. Live project pages come after go-live wiring.
          </p>
        </div>
        <div className="crm-hero__actions">
          <Link to="/crm/projects" className="crm-btn crm-btn--ghost">
            All projects
          </Link>
          <Link to="/crm/leads" className="crm-btn">
            Leads
          </Link>
        </div>
      </div>

      <div className="crm-detail-grid">
        <section className="crm-chart-card">
          <header className="crm-chart-card__head">
            <div>
              <h2>Health strip</h2>
              <p>{project.next}</p>
            </div>
            <span
              className={`crm-pulse__health${
                project.health < 55 ? ' is-low' : project.health >= 70 ? ' is-good' : ''
              }`}
            >
              {project.health}
            </span>
          </header>
          <dl className="crm-org-card__stats crm-org-card__stats--row">
            <div>
              <dt>Open</dt>
              <dd>{project.open}</dd>
            </div>
            <div>
              <dt>Hot</dt>
              <dd>{project.hot}</dd>
            </div>
            <div>
              <dt>Overdue</dt>
              <dd>{project.overdue}</dd>
            </div>
            <div>
              <dt>Unassigned</dt>
              <dd>{project.unassigned}</dd>
            </div>
          </dl>
        </section>

        <section className="crm-chart-card">
          <header className="crm-chart-card__head">
            <div>
              <h2>Who is assigned</h2>
              <p>People on this mandate</p>
            </div>
          </header>
          {project.people.length === 0 ? (
            <CrmEmpty
              title="No one assigned yet"
              hint="Put salespeople on this mandate from CRM Admin Settings or Team."
              actionTo="/crm/team"
              actionLabel="Open team"
            />
          ) : (
            <ul className="crm-link-list">
              {project.people.map((id) => (
                <li key={id}>
                  <Link to={`/crm/team/${id}`}>{personName(id)}</Link>
                </li>
              ))}
            </ul>
          )}
          {project.unassigned > 0 && (
            <p className="crm-org-card__meta" style={{ marginTop: 12 }}>
              {project.unassigned} leads still in the open pool for this project (sample).
            </p>
          )}
        </section>

        <section className="crm-chart-card">
          <header className="crm-chart-card__head">
            <div>
              <h2>Stage counts</h2>
              <p>Sample funnel on this mandate</p>
            </div>
          </header>
          {project.stages.length === 0 ? (
            <CrmEmpty
              title="No stage counts yet"
              hint="When live, New Lead through Booked counts for this project will show here."
              actionTo="/crm/leads"
              actionLabel="Open leads"
            />
          ) : (
            <ul className="crm-mini-table">
              {project.stages.map((row) => (
                <li key={row.label}>
                  <span>{row.label}</span>
                  <span>{row.count}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="crm-chart-card">
          <header className="crm-chart-card__head">
            <div>
              <h2>Recent work</h2>
              <p>Sample feed</p>
            </div>
          </header>
          {project.recent.length === 0 ? (
            <CrmEmpty
              title="No recent work yet"
              hint="Calls and stage moves on this mandate will list here once the desk is live."
              actionTo="/crm/leads"
              actionLabel="Open leads"
            />
          ) : (
            <ul className="crm-feed">
              {project.recent.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};

export default CrmProjectDetail;
