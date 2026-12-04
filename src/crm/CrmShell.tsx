import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Cookies from 'js-cookie';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import SpaceDashboardRoundedIcon from '@mui/icons-material/SpaceDashboardRounded';
import TodayRoundedIcon from '@mui/icons-material/TodayRounded';
import PeopleAltRoundedIcon from '@mui/icons-material/PeopleAltRounded';
import ViewKanbanRoundedIcon from '@mui/icons-material/ViewKanbanRounded';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import ApartmentRoundedIcon from '@mui/icons-material/ApartmentRounded';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import type { SvgIconComponent } from '@mui/icons-material';
import { rwGoldLogo } from '../assets';
import {
  CRM_ROLE_LABELS,
  CRM_ROLES,
  crmHomeRoute,
  crmNavHint,
  crmNavKeysForRole,
  isCrmRole,
  stubCrmRoleFromUserType,
  type CrmNavKey,
  type CrmRole,
} from './crmRoles';
import './crm.css';

const NAV_BY_KEY: Record<
  CrmNavKey,
  {
    to: string;
    label: string;
    short: string;
    end?: boolean;
    Icon: SvgIconComponent;
  }
> = {
  dashboard: {
    to: '/crm/dashboard',
    label: 'Dashboard',
    short: 'Dash',
    Icon: SpaceDashboardRoundedIcon,
  },
  my_day: {
    to: '/crm',
    label: 'My Day',
    short: 'Day',
    end: true,
    Icon: TodayRoundedIcon,
  },
  leads: {
    to: '/crm/leads',
    label: 'Leads',
    short: 'Leads',
    Icon: PeopleAltRoundedIcon,
  },
  pipeline: {
    to: '/crm/pipeline',
    label: 'Pipeline',
    short: 'Pipe',
    Icon: ViewKanbanRoundedIcon,
  },
  team: {
    to: '/crm/team',
    label: 'Team',
    short: 'Team',
    Icon: GroupsRoundedIcon,
  },
  projects: {
    to: '/crm/projects',
    label: 'Projects',
    short: 'Proj',
    Icon: ApartmentRoundedIcon,
  },
  settings: {
    to: '/crm/settings',
    label: 'Settings',
    short: 'Set',
    Icon: SettingsRoundedIcon,
  },
};

function navActive(pathname: string, to: string, end?: boolean) {
  if (end) return pathname === to || pathname === `${to}/`;
  return pathname === to || pathname.startsWith(`${to}/`);
}

function currentCrmRole() {
  const stored = Cookies.get('crm_role');
  if (isCrmRole(stored)) return stored;
  return stubCrmRoleFromUserType(Cookies.get('user_type'));
}

/**
 * Sales desk shell (UI locked). Graphite + champagne gold.
 * Phone dock, iPad/laptop sidebar, desktop app frame.
 * See documents/crm/RW-CRM-UI-LOCK.md
 */
const CrmShell: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [navOpen, setNavOpen] = useState(false);
  const [headerQuery, setHeaderQuery] = useState(() => searchParams.get('q') || '');
  const name = (Cookies.get('user_name') || Cookies.get('user_type') || 'Team').trim();
  const crmRole = currentCrmRole();
  const navKeys = crmNavKeysForRole(crmRole);
  const dockKeys = navKeys.slice(0, 5);

  useEffect(() => {
    setNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (location.pathname.startsWith('/crm/leads')) {
      setHeaderQuery(searchParams.get('q') || '');
    }
  }, [location.pathname, searchParams]);

  const goLeadSearch = (raw: string) => {
    const next = raw.trim();
    const to = next ? `/crm/leads?q=${encodeURIComponent(next)}` : '/crm/leads';
    navigate(to);
  };

  useEffect(() => {
    document.body.classList.toggle('crm-nav-lock', navOpen);
    return () => document.body.classList.remove('crm-nav-lock');
  }, [navOpen]);

  const logout = () => {
    Cookies.remove('access_token');
    Cookies.remove('user_type');
    Cookies.remove('user_name');
    Cookies.remove('crm_role');
    Cookies.remove('rw_service');
    Cookies.remove('menu_access');
    Cookies.remove('desk_access');
    Cookies.remove('user_department');
    localStorage.clear();
    navigate('/', { replace: true });
  };

  /** Stub preview until hierarchy APIs: walk each seat without re-login (shell review). */
  const previewSeat = (next: CrmRole) => {
    Cookies.set('crm_role', next);
    navigate(crmHomeRoute(next), { replace: true });
  };

  const homeTo = crmHomeRoute(crmRole);

  const renderNavLinks = (mode: 'side' | 'dock') =>
    (mode === 'dock' ? dockKeys : navKeys).map((key) => {
      const item = NAV_BY_KEY[key];
      const active = navActive(location.pathname, item.to, item.end);
      const Icon = item.Icon;
      const hint = crmNavHint(key, crmRole);
      return (
        <Link
          key={`${mode}-${item.to}`}
          to={item.to}
          className={`crm-nav__link${active ? ' is-on' : ''}`}
          aria-current={active ? 'page' : undefined}
        >
          {mode === 'dock' ? (
            <>
              <span className="crm-nav__icon" aria-hidden="true">
                <Icon fontSize="small" />
              </span>
              <span className="crm-nav__title">{item.short}</span>
            </>
          ) : (
            <>
              <span className="crm-nav__icon" aria-hidden="true">
                <Icon fontSize="small" />
              </span>
              <span className="crm-nav__copy">
                <span className="crm-nav__title">{item.label}</span>
                <span className="crm-nav__hint">{hint}</span>
              </span>
            </>
          )}
        </Link>
      );
    });

  return (
    <div className={`crm-root${navOpen ? ' is-nav-open' : ''}`}>
      <header className="crm-top">
        <button
          type="button"
          className="crm-top__menu"
          aria-expanded={navOpen}
          aria-controls="crm-side-nav"
          aria-label={navOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setNavOpen((open) => !open)}
        >
          {navOpen ? <CloseRoundedIcon fontSize="small" /> : <MenuRoundedIcon fontSize="small" />}
        </button>

        <Link to={homeTo} className="crm-top__brand" aria-label="Sales desk home">
          <img src={rwGoldLogo} alt="" className="crm-top__logo" />
          <div className="crm-top__grow">
            <p className="crm-top__kicker">Team RW · Sales CRM</p>
            <p className="crm-top__name">
              {name}
              <span className="crm-top__role"> · {CRM_ROLE_LABELS[crmRole]}</span>
            </p>
          </div>
        </Link>

        <form
          className="crm-top__search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            goLeadSearch(headerQuery);
          }}
        >
          <span className="crm-sr">Search phone or name</span>
          <SearchRoundedIcon className="crm-top__search-ico" fontSize="small" aria-hidden="true" />
          <input
            type="search"
            value={headerQuery}
            onChange={(e) => {
              const next = e.target.value;
              setHeaderQuery(next);
              const onList =
                location.pathname === '/crm/leads' || location.pathname === '/crm/leads/';
              if (onList) {
                const to = next.trim()
                  ? `/crm/leads?q=${encodeURIComponent(next)}`
                  : '/crm/leads';
                navigate(to, { replace: true });
              }
            }}
            placeholder="Search phone or name"
            autoComplete="off"
            aria-label="Search phone or name"
          />
        </form>

        <label className="crm-top__seat" title="Preview seat until live CRM roles ship">
          <span className="crm-sr">Preview seat</span>
          <select
            className="crm-top__seat-select"
            value={crmRole}
            onChange={(e) => previewSeat(e.target.value as CrmRole)}
            aria-label="Preview desk seat"
          >
            {CRM_ROLES.map((role) => (
              <option key={role} value={role}>
                {CRM_ROLE_LABELS[role]}
              </option>
            ))}
          </select>
        </label>

        <span className="crm-pill crm-pill--desk">Desk</span>
        <button type="button" className="crm-pill crm-pill--btn" onClick={logout}>
          <LogoutRoundedIcon fontSize="inherit" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </header>

      <div
        className="crm-nav-scrim"
        hidden={!navOpen}
        onClick={() => setNavOpen(false)}
        aria-hidden="true"
      />

      <div className="crm-body">
        <nav id="crm-side-nav" className="crm-nav" aria-label="CRM">
          <p className="crm-nav__label">Workspace</p>
          {renderNavLinks('side')}
          <p className="crm-nav__foot">Sales desk only · no HR or payments</p>
        </nav>

        <main className="crm-main">
          <Outlet />
        </main>
      </div>

      <nav className="crm-dock" aria-label="CRM mobile">
        {renderNavLinks('dock')}
      </nav>
    </div>
  );
};

export default CrmShell;
