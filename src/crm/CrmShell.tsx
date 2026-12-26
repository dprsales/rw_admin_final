import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Cookies from 'js-cookie';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import KeyboardDoubleArrowLeftRoundedIcon from '@mui/icons-material/KeyboardDoubleArrowLeftRounded';
import KeyboardDoubleArrowRightRoundedIcon from '@mui/icons-material/KeyboardDoubleArrowRightRounded';
import SpaceDashboardRoundedIcon from '@mui/icons-material/SpaceDashboardRounded';
import TodayRoundedIcon from '@mui/icons-material/TodayRounded';
import PeopleAltRoundedIcon from '@mui/icons-material/PeopleAltRounded';
import ViewKanbanRoundedIcon from '@mui/icons-material/ViewKanbanRounded';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import ApartmentRoundedIcon from '@mui/icons-material/ApartmentRounded';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import type { SvgIconComponent } from '@mui/icons-material';
import { rwGoldLogo } from '../assets';
import {
  CRM_ROLE_LABELS,
  crmHomeRoute,
  crmNavHint,
  isCrmRole,
  stubCrmRoleFromUserType,
  type CrmNavKey,
  isLeadershipUserType,
} from './crmRoles';
import { CRM_SCREEN_ROUTE, crmAccessMap, crmKeyForPath, crmVisibleKeys, currentCrmSeat, isSuperAdmin } from './crmAccess';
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
    short: 'Dashboard',
    Icon: SpaceDashboardRoundedIcon,
  },
  my_day: {
    to: '/crm',
    label: 'My Day',
    short: 'My Day',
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
    short: 'Pipeline',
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
    short: 'Projects',
    Icon: ApartmentRoundedIcon,
  },
  settings: {
    to: '/crm/settings',
    label: 'Settings',
    short: 'Settings',
    Icon: SettingsRoundedIcon,
  },
};

function navActive(pathname: string, to: string, end?: boolean) {
  if (end) return pathname === to || pathname === `${to}/`;
  return pathname === to || pathname.startsWith(`${to}/`);
}

function currentCrmRole() {
  if (isLeadershipUserType(Cookies.get('user_type'))) return 'crm_admin';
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
  // Tablet (768 to 1279 px): the sidebar is an icon rail; this opens it full width over the page.
  const [railOpen, setRailOpen] = useState(false);
  const [headerQuery, setHeaderQuery] = useState(() => searchParams.get('q') || '');
  const name = (Cookies.get('user_name') || Cookies.get('user_type') || 'Team').trim();
  const crmRole = currentCrmRole();
  // Screens come from People and access (Read only / Both), falling back to the CRM seat.
  const access = crmAccessMap();
  const navKeys = crmVisibleKeys(access);
  const dockKeys = navKeys.slice(0, 5);
  const screenKey = crmKeyForPath(location.pathname);
  const screenBlocked = screenKey !== null && !access[screenKey].read;
  const readOnlyHere = screenKey !== null && access[screenKey].read && !access[screenKey].write;

  useEffect(() => {
    setNavOpen(false);
    setRailOpen(false);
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
    Cookies.remove('menu_write_access');
    Cookies.remove('desk_access');
    Cookies.remove('user_department');
    localStorage.clear();
    navigate('/', { replace: true });
  };

  const seatHome = crmHomeRoute(crmRole);
  const seatHomeKey = crmKeyForPath(seatHome);
  const homeTo =
    seatHomeKey && access[seatHomeKey].read
      ? seatHome
      : navKeys.length
        ? CRM_SCREEN_ROUTE[navKeys[0]]
        : seatHome;

  // Landing on a screen this person cannot open: send them to the first one they can.
  useEffect(() => {
    if (screenBlocked && navKeys.length && location.pathname !== homeTo) {
      navigate(homeTo, { replace: true });
    }
  }, [screenBlocked, navKeys.length, homeTo, location.pathname, navigate]);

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
          title={mode === 'side' ? item.label : undefined}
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
    <div className={`crm-root${navOpen ? ' is-nav-open' : ''}${railOpen ? ' is-rail-open' : ''}`}>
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

        {access.leads.read ? (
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
        ) : null}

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
      <div
        className="crm-rail-scrim"
        hidden={!railOpen}
        onClick={() => setRailOpen(false)}
        aria-hidden="true"
      />

      <div className="crm-body">
        <nav id="crm-side-nav" className="crm-nav" aria-label="CRM">
          <button
            type="button"
            className="crm-nav__rail-toggle"
            onClick={() => setRailOpen((open) => !open)}
            aria-expanded={railOpen}
            aria-label={railOpen ? 'Collapse menu' : 'Expand menu'}
            title={railOpen ? 'Collapse menu' : 'Expand menu'}
          >
            {railOpen ? (
              <KeyboardDoubleArrowLeftRoundedIcon fontSize="small" />
            ) : (
              <KeyboardDoubleArrowRightRoundedIcon fontSize="small" />
            )}
          </button>
          <p className="crm-nav__label">Workspace</p>
          {renderNavLinks('side')}
          {isSuperAdmin() || currentCrmSeat() === 'crm_admin' ? (
            <Link
              to="/crm/change-log"
              className={`crm-nav__link${navActive(location.pathname, '/crm/change-log') ? ' is-on' : ''}`}
              aria-current={navActive(location.pathname, '/crm/change-log') ? 'page' : undefined}
              title={isSuperAdmin() ? 'Change log' : 'Lead transfers'}
            >
              <span className="crm-nav__icon" aria-hidden="true">
                <HistoryRoundedIcon fontSize="small" />
              </span>
              <span className="crm-nav__copy">
                <span className="crm-nav__title">{isSuperAdmin() ? 'Change log' : 'Lead transfers'}</span>
                <span className="crm-nav__hint">{isSuperAdmin() ? 'Super admin' : 'Who moved which lead'}</span>
              </span>
            </Link>
          ) : null}
          <p className="crm-nav__foot">Sales desk only · no HR or payments</p>
        </nav>

        <main className="crm-main">
          {screenBlocked ? (
            <section className="crm-page">
              <p className="crm-banner crm-banner--warn" role="alert">
                {navKeys.length
                  ? 'This screen is not on your access. Opening your first screen.'
                  : 'No Sales CRM screens are on your access yet. Ask a super admin to tick them in People and access.'}
              </p>
            </section>
          ) : (
            <>
              {readOnlyHere ? (
                <p className="crm-banner crm-readonly-note" role="note">
                  Read only on this screen. You can view; saving is off. Ask a super admin for Both
                  (Read + Write).
                </p>
              ) : null}
              <Outlet />
            </>
          )}
        </main>
      </div>

      <nav className="crm-dock" aria-label="CRM mobile">
        {renderNavLinks('dock')}
      </nav>
    </div>
  );
};

export default CrmShell;
