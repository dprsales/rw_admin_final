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

/** Team list. Salesperson never lands here. No sample company names. */
const CrmTeam: React.FC = () => {
  const crmRole = currentCrmRole();
  const home = crmHomeRoute(crmRole);
  const homeLabel = home.includes('dashboard') ? 'Dashboard' : 'My Day';

  if (!isCrmLeadership(crmRole)) {
    return <Navigate to="/crm" replace />;
  }

  return (
    <div className="crm-page crm-page--wide">
      <nav className="crm-crumbs" aria-label="Breadcrumb">
        <Link to={home}>{homeLabel}</Link>
        <span className="crm-crumbs__sep" aria-hidden="true">
          /
        </span>
        <span className="crm-crumbs__current">Team</span>
      </nav>

      <div className="crm-hero">
        <div>
          <p className="crm-kicker">Team · {CRM_ROLE_LABELS[crmRole]}</p>
          <h1 className="crm-title">People on your desk</h1>
          <p className="crm-sub">
            Set seat, reports-to, and project ticks in Settings. The lead API already hides other
            books.
          </p>
        </div>
        <Link to="/crm/settings" className="crm-btn">
          People and access
        </Link>
      </div>

      <CrmEmpty
        title="Use Settings to set the line"
        hint="Pick who reports to whom and which mandates they may work. My Day, Pipeline, and Dashboard then show that scope only."
        actionTo="/crm/settings"
        actionLabel="Open settings"
      />
    </div>
  );
};

export default CrmTeam;
