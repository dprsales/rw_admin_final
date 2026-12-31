import React, { useState } from 'react';
import {
  Box,
  IconButton,
  Tooltip,
  Typography,
  Drawer,
  useMediaQuery,
} from '@mui/material';
import type { SvgIconProps } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import SpaceDashboardRoundedIcon from '@mui/icons-material/SpaceDashboardRounded';
import FolderOpenRoundedIcon from '@mui/icons-material/FolderOpenRounded';
import PersonSearchRoundedIcon from '@mui/icons-material/PersonSearchRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import HandshakeRoundedIcon from '@mui/icons-material/HandshakeRounded';
import DesignServicesRoundedIcon from '@mui/icons-material/DesignServicesRounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import FactCheckRoundedIcon from '@mui/icons-material/FactCheckRounded';
import ApartmentRoundedIcon from '@mui/icons-material/ApartmentRounded';
import GroupRoundedIcon from '@mui/icons-material/GroupRounded';
import BadgeRoundedIcon from '@mui/icons-material/BadgeRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import AccountBalanceWalletRoundedIcon from '@mui/icons-material/AccountBalanceWalletRounded';
import ArticleRoundedIcon from '@mui/icons-material/ArticleRounded';
import PhotoLibraryRoundedIcon from '@mui/icons-material/PhotoLibraryRounded';
import QueryStatsRoundedIcon from '@mui/icons-material/QueryStatsRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import HubRoundedIcon from '@mui/icons-material/HubRounded';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import { useNavigate } from 'react-router-dom';
import Cookies from 'js-cookie';
import { sidebarSkyline } from '../../assets';
import { canOpenRoute, menuAccessFromCookie } from '../../utils/roles';
import { tokens } from '../../Theme/tokens';
import { useHiddenMenus } from './hiddenMenus';

interface TabPanelProps {
  group: MenuGroup;
  icon: React.ComponentType<SvgIconProps>;
  label: string;
  route: string;
}

type MenuGroup = 'Overview' | 'Sales' | 'Marketing' | 'Partners' | 'People' | 'Money' | 'Setup';

/** One soft icon colour per group, so the eye finds the area before reading. Gold is only for the open screen. */
const GROUP_TONE: Record<MenuGroup, string> = {
  Overview: '#C9CED6',
  Sales: '#85B7EB',
  Marketing: '#ED93B1',
  Partners: '#F0997B',
  People: '#AFA9EC',
  Money: '#5DCAA5',
  Setup: '#C9CED6',
};

/** One icon per screen, listed group by group in the order the sidebar shows them. */
export const adminTabs: TabPanelProps[] = [
  { group: 'Overview', icon: SpaceDashboardRoundedIcon, label: 'Dashboard', route: '/dashboard' },
  { group: 'Overview', icon: HistoryRoundedIcon, label: 'Activity', route: '/activity' },
  { group: 'Sales', icon: PersonSearchRoundedIcon, label: 'Leads', route: '/leads' },
  { group: 'Sales', icon: FolderOpenRoundedIcon, label: 'Projects', route: '/projects' },
  { group: 'Sales', icon: ApartmentRoundedIcon, label: 'Listings', route: '/listings' },
  { group: 'Marketing', icon: DesignServicesRoundedIcon, label: 'Branding & Marketing', route: '/service-briefs' },
  { group: 'Marketing', icon: ArticleRoundedIcon, label: 'Blogs', route: '/blogs' },
  { group: 'Marketing', icon: PhotoLibraryRoundedIcon, label: 'Gallery', route: '/gallery' },
  { group: 'Partners', icon: HandshakeRoundedIcon, label: 'Channel Partners', route: '/channel-partners' },
  { group: 'Partners', icon: StorefrontRoundedIcon, label: 'Vendor List', route: '/vendors' },
  { group: 'Partners', icon: FactCheckRoundedIcon, label: 'Listed Vendors', route: '/vendor-partners' },
  { group: 'People', icon: DescriptionRoundedIcon, label: 'Careers', route: '/applications' },
  { group: 'People', icon: BadgeRoundedIcon, label: 'Employees', route: '/employees' },
  { group: 'Money', icon: AccountBalanceWalletRoundedIcon, label: 'Spend', route: '/money' },
  { group: 'Money', icon: PaymentsRoundedIcon, label: 'Payments', route: '/payments' },
  { group: 'Money', icon: QueryStatsRoundedIcon, label: 'Projection', route: '/projections' },
  { group: 'Setup', icon: GroupRoundedIcon, label: 'Users', route: '/users' },
  { group: 'Setup', icon: HubRoundedIcon, label: 'Integrations', route: '/integrations' },
];

interface TabsProps {
  selectedTab: string;
  onTabChange: (route: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

/** Brand: black ground, ivory labels, gold only as accent (not every word). */
const BG = tokens.sidebar;
const CHIP = tokens.panel;
const LINE = tokens.border;
const INK = tokens.text;
const MUTED = tokens.textMuted;
const GOLD = tokens.gold;
const EXPANDED = 220;
const COLLAPSED = 72;
/** Single source of truth for the fixed topbar offset (also used by Layout.tsx / Layout.css). */
export const TOPBAR_H = 64;
const MOBILE_DRAWER_WIDTH = 'min(268px, 85vw)';

const Tabs: React.FC<TabsProps> = ({
  selectedTab,
  onTabChange,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onMobileClose,
}) => {
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const role = Cookies.get('user_type');
  const menus = menuAccessFromCookie(Cookies.get('menu_access'));
  const tabs = adminTabs.filter((tab) => canOpenRoute(role, tab.route, menus));
  const { hidden, ready, toggle } = useHiddenMenus();
  // Never remembered: closed again after a reload or a new sign-in, so it cannot be seen by accident.
  const [hiddenOpen, setHiddenOpen] = useState(false);
  const shownTabs = tabs.filter((tab) => !hidden.includes(tab.route));
  const hiddenTabs = tabs.filter((tab) => hidden.includes(tab.route));
  const width = collapsed && !isMobile ? COLLAPSED : EXPANDED;

  const go = (route: string) => {
    navigate(route);
    onTabChange(route);
    if (isMobile) onMobileClose();
  };

  const renderTab = (tab: TabPanelProps) => {
    const active =
      selectedTab === tab.route ||
      (tab.route !== '/dashboard' && selectedTab.startsWith(tab.route));
    const Icon = tab.icon;
    const isHidden = hidden.includes(tab.route);

    const item = (
      <Box
        component="button"
        type="button"
        onClick={() => go(tab.route)}
        sx={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 1.25,
          justifyContent: collapsed && !isMobile ? 'center' : 'flex-start',
          border: 0,
          cursor: 'pointer',
          textAlign: 'left',
          borderRadius: '10px',
          mb: 0.25,
          minHeight: isMobile ? 44 : 38,
          pl: collapsed && !isMobile ? 1 : 1.35,
          pr: isMobile ? 4.5 : 1,
          py: 0.75,
          backgroundColor: active ? tokens.goldSoft : 'transparent',
          boxShadow: active
            ? `inset 3px 0 0 ${GOLD}, 0 0 18px ${tokens.goldSoft}`
            : 'none',
          transition: 'background-color 0.15s ease, color 0.15s ease, box-shadow 0.2s ease',
          '&:hover': {
            backgroundColor: active ? tokens.goldSoft : tokens.overlay,
          },
        }}
      >
        <Icon
          aria-hidden="true"
          sx={{
            fontSize: 19,
            flexShrink: 0,
            color: active ? GOLD : GROUP_TONE[tab.group],
          }}
        />
        {(!collapsed || isMobile) && (
          <Typography
            sx={{
              fontSize: 13.5,
              fontWeight: active ? 650 : 500,
              color: active ? tokens.textWhite : '#D9DDE4',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {tab.label}
          </Typography>
        )}
      </Box>
    );

    return (
      <Box
        key={tab.route}
        sx={{
          width: '100%',
          position: 'relative',
          // Revealed by pointing at the row or tabbing to it; always there on touch screens.
          '& .menu-hide': { opacity: 0 },
          '&:hover .menu-hide, & .menu-hide:focus-visible': { opacity: 1 },
          // The name gives way to the button only while the button shows.
          '&:hover > button:first-of-type, &:focus-within > button:first-of-type': { pr: collapsed && !isMobile ? 1 : 4.5 },
          '@media (hover: none)': { '& .menu-hide': { opacity: 0.7 } },
        }}
      >
        {collapsed && !isMobile ? (
          <Tooltip title={tab.label} placement="right">
            {item}
          </Tooltip>
        ) : (
          <>
            {item}
            <Tooltip title={isHidden ? 'Show in menu' : 'Hide from menu'} placement="right">
              <IconButton
                className="menu-hide"
                size="small"
                disabled={!ready}
                onClick={() => toggle(tab.route)}
                aria-label={isHidden ? `Show ${tab.label} in menu` : `Hide ${tab.label} from menu`}
                sx={{ position: 'absolute', right: 6, top: isMobile ? 8 : 5, width: 28, height: 28, color: MUTED, '&:hover': { color: GOLD } }}
              >
                {isHidden ? <VisibilityRoundedIcon sx={{ fontSize: 16 }} /> : <VisibilityOffRoundedIcon sx={{ fontSize: 16 }} />}
              </IconButton>
            </Tooltip>
          </>
        )}
      </Box>
    );
  };

  const navBody = (
    <Box
      sx={{
        width: isMobile ? MOBILE_DRAWER_WIDTH : width,
        height: '100%',
        backgroundColor: BG,
        display: 'flex',
        flexDirection: 'column',
        borderRight: `1px solid ${LINE}`,
        transition: 'width 0.2s ease',
      }}
    >
      {!isMobile && (
        <Box
          sx={{
            display: 'flex',
            justifyContent: collapsed ? 'center' : 'space-between',
            alignItems: 'center',
            px: 1.25,
            py: 1.1,
            borderBottom: `1px solid ${LINE}`,
            flexShrink: 0,
            gap: 1,
          }}
        >
          {!collapsed ? (
            <Typography
              sx={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: MUTED,
                pl: 0.5,
              }}
            >
              Menu
            </Typography>
          ) : null}
          <Tooltip title={collapsed ? 'Expand menu' : 'Minimise menu'}>
            <IconButton
              onClick={onToggleCollapse}
              size="small"
              sx={{
                color: MUTED,
                border: `1px solid ${LINE}`,
                borderRadius: '8px',
                '&:hover': { color: GOLD, borderColor: GOLD },
              }}
            >
              {collapsed ? <ChevronRightIcon fontSize="small" /> : <ChevronLeftIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
        </Box>
      )}

      <Box
        className="admin-sidebar-scroll"
        sx={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          py: 1.25,
          px: collapsed && !isMobile ? 0.75 : 1.25,
        }}
      >
        {shownTabs.map((tab, index) => {
          const first = index > 0 && shownTabs[index - 1].group !== tab.group;
          return (
            <React.Fragment key={tab.route}>
              {first ? (
                collapsed && !isMobile ? (
                  <Box sx={{ height: '1px', bgcolor: LINE, mx: 1, my: 1 }} />
                ) : (
                  <Typography sx={{ fontSize: 11.5, fontWeight: 600, color: MUTED, pl: 1.35, pt: 1.5, pb: 0.5 }}>
                    {tab.group}
                  </Typography>
                )
              ) : null}
              {renderTab(tab)}
            </React.Fragment>
          );
        })}
        {hiddenTabs.length ? (
          <Box sx={{ mt: 1, pt: 1, borderTop: `1px solid ${LINE}` }}>
            <Tooltip title={collapsed && !isMobile ? `Hidden (${hiddenTabs.length})` : ''} placement="right">
              <Box
                component="button"
                type="button"
                onClick={() => setHiddenOpen((open) => !open)}
                aria-expanded={hiddenOpen}
                aria-label={`Hidden menus, ${hiddenTabs.length}`}
                sx={{
                  width: '100%',
                  minHeight: 40,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: collapsed && !isMobile ? 'center' : 'flex-start',
                  gap: 1.25,
                  px: collapsed && !isMobile ? 1 : 1.35,
                  mb: 0.5,
                  border: 0,
                  borderRadius: '10px',
                  cursor: 'pointer',
                  color: MUTED,
                  backgroundColor: 'transparent',
                  '&:hover': { backgroundColor: tokens.overlay, color: INK },
                }}
              >
                <VisibilityOffRoundedIcon aria-hidden="true" sx={{ fontSize: 18, opacity: 0.75 }} />
                {!collapsed || isMobile ? (
                  <>
                    <Typography sx={{ fontSize: 13.5, fontWeight: 500, flex: 1, textAlign: 'left' }}>
                      Hidden ({hiddenTabs.length})
                    </Typography>
                    <ExpandMoreRoundedIcon
                      aria-hidden="true"
                      sx={{ fontSize: 18, transform: hiddenOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s ease' }}
                    />
                  </>
                ) : null}
              </Box>
            </Tooltip>
            {hiddenOpen ? hiddenTabs.map(renderTab) : null}
          </Box>
        ) : null}
      </Box>

      {/* Gold skyline — anchored to the sidebar's own bottom, below the scroll area. */}
      <Box
        aria-hidden="true"
        sx={{
          position: 'relative',
          flexShrink: 0,
          height: collapsed && !isMobile ? 92 : 'clamp(104px, 15vh, 156px)',
          backgroundColor: BG,
          backgroundImage: `url(${sidebarSkyline})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center 72%',
          backgroundRepeat: 'no-repeat',
          pointerEvents: 'none',
          opacity: collapsed && !isMobile ? 0.55 : 0.78,
          '&::before': {
            content: '""',
            position: 'absolute',
            inset: 0,
            background:
              `linear-gradient(180deg, ${BG} 0%, rgba(11,10,9,0.82) 14%, rgba(11,10,9,0.24) 48%, rgba(11,10,9,0.42) 100%)`,
          },
          '&::after': {
            content: '""',
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(90deg, rgba(11,10,9,0.42) 0%, transparent 20%, transparent 80%, rgba(11,10,9,0.42) 100%)',
          },
        }}
      />
    </Box>
  );

  if (isMobile) {
    return (
      <Drawer
        open={mobileOpen}
        onClose={onMobileClose}
        ModalProps={{ keepMounted: true }}
        sx={{
          '& .MuiDrawer-paper': {
            width: MOBILE_DRAWER_WIDTH,
            backgroundColor: BG,
            top: TOPBAR_H,
            height: `calc(100% - ${TOPBAR_H}px)`,
            borderRight: `1px solid ${LINE}`,
          },
        }}
      >
        {navBody}
      </Drawer>
    );
  }

  return (
    <Box
      sx={{
        width,
        height: `calc(100vh - ${TOPBAR_H}px)`,
        position: 'fixed',
        top: TOPBAR_H,
        left: 0,
        zIndex: theme.zIndex.drawer - 1,
        transition: 'width 0.2s ease',
      }}
    >
      {navBody}
    </Box>
  );
};

export default Tabs;
export { EXPANDED as SIDEBAR_EXPANDED, COLLAPSED as SIDEBAR_COLLAPSED };
