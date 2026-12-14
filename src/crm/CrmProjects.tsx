import React from 'react';
import { Link, Navigate } from 'react-router-dom';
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
import CrmEmpty from './CrmEmpty';

function currentCrmRole(): CrmRole {
  if (isLeadershipUserType(Cookies.get('user_type'))) return 'crm_admin';
  const stored = Cookies.get('crm_role');
  if (isCrmRole(stored)) return stored;
  return stubCrmRoleFromUserType(Cookies.get('user_type'));
}

/** Projects hub. Salesperson never lands here. No sample mandates. */
const CrmProjects: React.FC = () => {
  const crmRole = currentCrmRole();
  const home = crmHomeRoute(crmRole);
  const homeLabel = home.includes('dashboard') ? 'Dashboard' : 'My Day';

  // Screen access (People and access, or CRM seat) is checked by the CRM shell.

  return (
    <div className="crm-page crm-page--wide">
      <nav className="crm-crumbs" aria-label="Breadcrumb">
        <Link to={home}>{homeLabel}</Link>
        <span className="crm-crumbs__sep" aria-hidden="true">
          /
        </span>
        <span className="crm-crumbs__current">Projects</span>
      </nav>

      <div className="crm-hero">
        <div>
          <p className="crm-kicker">Projects · {CRM_ROLE_LABELS[crmRole]}</p>
          <h1 className="crm-title">Mandates in play</h1>
          <p className="crm-sub">
            Tick which mandates a person may work in Settings. Lists and funnel already hide the rest.
          </p>
        </div>
        <Link to="/crm/settings" className="crm-btn">
          Project ticks
        </Link>
      </div>

      <CrmEmpty
        title="Project hub uses the ticks"
        hint="Grant mandates on People and access. Dashboard already counts only those projects in your scope."
        actionTo="/crm/settings"
        actionLabel="Open settings"
      />
    </div>
  );
};

export default CrmProjects;
