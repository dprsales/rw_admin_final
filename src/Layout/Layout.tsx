import React, { useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './Admin/Header';
import Tabs, { SIDEBAR_COLLAPSED, SIDEBAR_EXPANDED, TOPBAR_H } from './Admin/Tabs';
import './Layout.css';
import Cookies from 'js-cookie';
import { Alert, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import {
  canEnterApp,
  canWriteRoute,
  menuAccessFromCookie,
  menuWriteAccessFromCookie,
} from '../utils/roles';
import { MenuWriteProvider } from '../utils/menuWrite';
import { tokens } from '../Theme/tokens';

const COLLAPSE_KEY = 'rw_admin_sidebar_collapsed';

const Layout = () => {
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [selectedTab, setSelectedTab] = useState(() => {
    const path = location.pathname.split('/')[1];
    return `/${path}`;
  });
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const userType = Cookies.get('user_type');
  const menus = menuAccessFromCookie(Cookies.get('menu_access'));
  const writeMenus = menuWriteAccessFromCookie(Cookies.get('menu_write_access'));

  useEffect(() => {
    const path = location.pathname.split('/')[1];
    setSelectedTab(`/${path}`);
    setMobileOpen(false);
  }, [location]);

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  const readOnlyHere = useMemo(
    () => !canWriteRoute(userType, selectedTab, menus, writeMenus),
    [userType, selectedTab, menus, writeMenus],
  );

  if (!canEnterApp(userType, menus)) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: tokens.dangerText }}>Access denied.</div>
    );
  }

  const sidebarWidth = isMobile
    ? 0
    : collapsed
      ? SIDEBAR_COLLAPSED
      : SIDEBAR_EXPANDED;

  return (
    <div
      className="layout-container"
      style={{ '--topbar-h': `${TOPBAR_H}px` } as React.CSSProperties}
    >
      <Header
        selectedTab={selectedTab}
        onMenuClick={() => setMobileOpen((open) => !open)}
        showMenuButton={isMobile}
      />
      <Tabs
        selectedTab={selectedTab}
        onTabChange={setSelectedTab}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((v) => !v)}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />
      <div
        className={`content-container${readOnlyHere ? ' rw-readonly' : ''}`}
        style={{
          marginLeft: sidebarWidth,
          transition: 'margin-left 0.2s ease',
          height: `calc(100vh - ${TOPBAR_H}px)`,
          overflowY: 'auto',
        }}
      >
        <MenuWriteProvider forcePath={selectedTab}>
          {readOnlyHere ? (
            <Alert severity="info" sx={{ mx: 2, mt: 2, mb: 0 }}>
              Read only on this screen. You can view data, not save or delete. Add, Edit, and Delete
              stay hidden. A super admin can grant Both (Read + Write) in People and access.
            </Alert>
          ) : null}
          <Outlet />
        </MenuWriteProvider>
      </div>
    </div>
  );
};

export default Layout;
