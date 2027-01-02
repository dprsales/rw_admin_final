import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Select,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  changeUserEmail,
  resetUserPassword,
  setUserAccess,
  updateUserAccessProfile,
} from '../../api/services';
import {
  ADMIN_MENU_ROUTES,
  CRM_MENU_ROUTES,
  DEPARTMENT_LABELS,
  ROLE_LABELS,
  STAFF_MENU_LABELS,
  STAFF_MENU_ROUTES,
  USER_DEPARTMENTS,
  USER_ROLES,
  defaultDepartmentForRole,
  defaultDeskAccessForRole,
  defaultWriteRoutesForRole,
  roleDefaultRoutes,
  roleSatisfies,
  type DeskAccess,
  type UserDepartment,
  type UserRole,
} from '../../utils/roles';
import JobRoleField from '../../Components/Inputs/JobRoleField';
import { CrmLevelField, LoginAccessField } from '../../Components/Inputs/UserAccessFields';
import { tokens } from '../../Theme/tokens';
import { COMPANY_DOMAIN, fullEmail } from '../../utils/companyEmail';
import { useCanWrite } from '../../utils/menuWrite';

const ADMIN_ROUTES_LIST = [...ADMIN_MENU_ROUTES];
const CRM_ROUTES_LIST = [...CRM_MENU_ROUTES];

export type ManageUser = {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
  usertype: UserRole;
  jobRole?: string | null;
  crmRole?: string | null;
  department?: string | null;
  menuAccess?: string[] | null;
  menuWriteAccess?: string[] | null;
  deskAccess?: string[] | null;
  accessEnabled?: boolean;
  marketingHead?: boolean;
  leadScope?: string | null;
};

type UserManageModalProps = {
  open: boolean;
  user: ManageUser | null;
  actorRole: string | undefined;
  isSelf: boolean;
  onClose: () => void;
  onSaved: () => void;
  onRequestDelete: (user: ManageUser) => void;
};

type LeadScope = 'all' | 'website_meta';
const savedLeadScope = (user: ManageUser): LeadScope => (user.leadScope === 'website_meta' ? 'website_meta' : 'all');
/** Screens that list company leads. */
const LEAD_SCREENS = /^\/(leads|service-briefs|crm)(\/|$)/;
const LEAD_SCOPE_OPTIONS: { value: LeadScope; label: string; hint: string }[] = [
  { value: 'all', label: 'All leads', hint: 'Every lead their role opens.' },
  {
    value: 'website_meta',
    label: 'Website and Meta leads only',
    hint: 'Client project lists, walk-ins and leads others add by hand stay hidden. If a teammate has the lead, they can see it but not change it.',
  },
];

const assignableRoles = (actorRole: unknown): UserRole[] =>
  USER_ROLES.filter(
    (role) => role !== 'super_admin' || roleSatisfies(actorRole, 'super_admin'),
  );

const UserManageModal: React.FC<UserManageModalProps> = ({
  open,
  user,
  actorRole,
  isSelf,
  onClose,
  onSaved,
  onRequestDelete,
}) => {
  const canWrite = useCanWrite();
  const allowedRoles = useMemo(() => assignableRoles(actorRole), [actorRole]);

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [usertype, setUsertype] = useState<UserRole>('customer');
  const [jobRole, setJobRole] = useState('');
  const [crmRole, setCrmRole] = useState('salesperson');
  const [department, setDepartment] = useState('');
  const [desks, setDesks] = useState<DeskAccess[]>([]);
  const [marketingHead, setMarketingHead] = useState(false);
  const [leadScope, setLeadScope] = useState<LeadScope>('all');
  const [useCustomMenus, setUseCustomMenus] = useState(false);
  const [menus, setMenus] = useState<string[]>([]);
  const [writeMenus, setWriteMenus] = useState<string[]>([]);
  const [nextPassword, setNextPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const roleDefaults = useMemo(() => roleDefaultRoutes(usertype), [usertype]);
  const openScreens = useCustomMenus ? menus : roleDefaults;
  // A salesperson only ever sees their own leads, so there is nothing to pick for them.
  const canPickLeads =
    !['super_admin', 'customer'].includes(usertype) &&
    !(usertype === 'sales' && crmRole === 'salesperson') &&
    (openScreens === null || openScreens.some((r) => LEAD_SCREENS.test(r)));
  const phoneDigits = phone.replace(/\D/g, '').slice(-10);
  const canEditEmail = canWrite && !isSelf && actorRole === 'super_admin';
  const nextEmail = fullEmail(email);
  const emailInvalid = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail);
  const emailChanged = canEditEmail && Boolean(user) && nextEmail !== String(user?.email || '').toLowerCase();
  const phoneInvalid = phone.length > 0 && !/^[6-9][0-9]{9}$/.test(phoneDigits);
  const nameInvalid = displayName.trim().length > 0 && displayName.trim().length < 2;

  useEffect(() => {
    if (!open || !user) return;
    setDisplayName(user.name || '');
    setPhone(user.phone || '');
    setEmail(user.email || '');
    setUsertype(user.usertype);
    setJobRole(user.jobRole || '');
    setCrmRole(user.crmRole || 'salesperson');
    setDepartment(user.department || defaultDepartmentForRole(user.usertype) || '');
    const hasCustom = Array.isArray(user.menuAccess);
    const openMenus = hasCustom
      ? [...user.menuAccess!]
      : [...(roleDefaultRoutes(user.usertype) ?? [])];
    setUseCustomMenus(hasCustom);
    setMenus(openMenus);
    if (hasCustom) {
      const writes = Array.isArray(user.menuWriteAccess)
        ? user.menuWriteAccess.filter((r) => openMenus.includes(r))
        : user.usertype === 'ceo'
          ? []
          : [...openMenus];
      setWriteMenus(writes);
    } else {
      setWriteMenus(defaultWriteRoutesForRole(user.usertype, openMenus));
    }
    setDesks(
      Array.isArray(user.deskAccess) && user.deskAccess.length
        ? (user.deskAccess.filter((d) => d === 'admin' || d === 'crm') as DeskAccess[])
        : defaultDeskAccessForRole(user.usertype),
    );
    setMarketingHead(Boolean(user.marketingHead));
    setLeadScope(savedLeadScope(user));
    setNextPassword('');
    setShowPassword(false);
  }, [open, user]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('No user');
      if (!desks.length) throw new Error('Pick at least one desk');
      const nextName = displayName.trim();
      if (nextName.length < 2) throw new Error('Enter a name (at least 2 characters)');
      if (!/^[6-9][0-9]{9}$/.test(phoneDigits)) {
        throw new Error('Enter a valid 10-digit Indian mobile number');
      }
      // First, so a taken email stops the save before anything else changes.
      if (emailChanged) await changeUserEmail(user._id, nextEmail);
      return updateUserAccessProfile(user._id, {
        name: nextName,
        phone: phoneDigits,
        usertype: usertype !== user.usertype ? usertype : undefined,
        ...(jobRole !== (user.jobRole || '') ? { jobRole } : {}),
        ...(usertype === 'sales' && crmRole !== (user.crmRole || 'salesperson') ? { crmRole } : {}),
        department: department || undefined,
        deskAccess: desks,
        marketingHead: usertype === 'marketing' ? marketingHead : false,
        ...(canPickLeads && leadScope !== savedLeadScope(user) ? { leadScope } : {}),
        ...(useCustomMenus
          ? {
              menuAccess: menus,
              menuWriteAccess: writeMenus.filter((r) => menus.includes(r)),
            }
          : { useRoleDefaults: true }),
      });
    },
    onSuccess: (response: any) => {
      toast.success(response?.data?.message ?? 'User access saved');
      onSaved();
      onClose();
    },
    onError: (error: any) => {
      const raw = error?.response?.data?.message ?? error?.message;
      const detail = Array.isArray(raw)
        ? raw.join(', ')
        : typeof raw === 'string'
          ? raw
          : 'Could not save access';
      toast.error(detail);
    },
  });

  const passwordMutation = useMutation({
    mutationFn: () => {
      if (!user) return Promise.reject(new Error('No user'));
      return resetUserPassword(user._id, nextPassword);
    },
    onSuccess: (response: any) => {
      toast.success(response?.data?.message ?? 'Password updated');
      setNextPassword('');
      onSaved();
    },
    onError: (error: any) =>
      toast.error(error?.response?.data?.message ?? 'Could not set password'),
  });

  const signInMutation = useMutation({
    mutationFn: (enabled: boolean) => {
      if (!user) return Promise.reject(new Error('No user'));
      return setUserAccess(user._id, enabled);
    },
    onSuccess: (_r, enabled) => {
      toast.success(enabled ? 'Sign-in restored' : 'Sign-in removed');
      onSaved();
    },
    onError: (error: any) =>
      toast.error(error?.response?.data?.message ?? 'Could not update sign-in'),
  });

  const changeUsertype = (next: UserRole) => {
    if (next === usertype) return;
    setUsertype(next);
    setDepartment(defaultDepartmentForRole(next) || department);
    if (!useCustomMenus) {
      const openMenus = [...(roleDefaultRoutes(next) ?? [])];
      setMenus(openMenus);
      setWriteMenus(defaultWriteRoutesForRole(next, openMenus));
    }
    setDesks(defaultDeskAccessForRole(next));
  };

  const toggleDesk = (desk: DeskAccess) => {
    setDesks((current) =>
      current.includes(desk)
        ? current.filter((d) => d !== desk)
        : [...current, desk],
    );
  };

  const toggleMenu = (route: string) => {
    setMenus((current) => {
      if (current.includes(route)) {
        setWriteMenus((writes) => writes.filter((r) => r !== route));
        return current.filter((r) => r !== route);
      }
      if (usertype !== 'ceo') {
        setWriteMenus((writes) =>
          writes.includes(route) ? writes : [...writes, route],
        );
      }
      return [...current, route];
    });
  };

  const setMenuLevel = (route: string, level: 'read' | 'write') => {
    if (!menus.includes(route)) return;
    setWriteMenus((current) => {
      if (level === 'write') {
        return current.includes(route) ? current : [...current, route];
      }
      return current.filter((r) => r !== route);
    });
  };

  const setGroupMenus = (group: string[], selected: boolean) => {
    setMenus((current) => {
      const without = current.filter((r) => !group.includes(r));
      const next = selected ? [...without, ...group] : without;
      setWriteMenus((writes) => {
        const cleared = writes.filter((r) => !group.includes(r));
        if (!selected) return cleared;
        if (usertype === 'ceo') return cleared;
        return [...cleared, ...group];
      });
      return next;
    });
  };

  const loadRoleDefaultsForGroup = (group: string[]) => {
    const defaults = roleDefaultRoutes(usertype) ?? [...STAFF_MENU_ROUTES];
    const fromRole = group.filter((r) => defaults.includes(r));
    setMenus((current) => {
      const without = current.filter((r) => !group.includes(r));
      return [...without, ...fromRole];
    });
    setWriteMenus((current) => {
      const without = current.filter((r) => !group.includes(r));
      if (usertype === 'ceo') return without;
      return [...without, ...fromRole];
    });
  };

  const renderMenuGroup = (title: string, blurb: string, group: string[]) => {
    const selectedCount = group.filter((r) => menus.includes(r)).length;
    const writeCount = group.filter((r) => writeMenus.includes(r)).length;
    return (
      <Box
        sx={{
          p: 1.5,
          borderRadius: 2,
          border: `1px solid ${tokens.border}`,
          bgcolor: tokens.surfaceAlt,
        }}
      >
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ sm: 'center' }}
          spacing={1}
          sx={{ mb: 1 }}
        >
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              {title}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {blurb}
              {` · ${selectedCount}/${group.length} open · ${writeCount} both · ${Math.max(0, selectedCount - writeCount)} read only`}
            </Typography>
          </Box>
          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
            <Button size="small" onClick={() => loadRoleDefaultsForGroup(group)}>
              Role defaults
            </Button>
            <Button size="small" onClick={() => setGroupMenus(group, true)}>
              All
            </Button>
            <Button size="small" onClick={() => setGroupMenus(group, false)}>
              None
            </Button>
            <Button
              size="small"
              disabled={!selectedCount}
              onClick={() =>
                setWriteMenus((current) => {
                  const without = current.filter((r) => !group.includes(r));
                  return without;
                })
              }
            >
              All read only
            </Button>
            <Button
              size="small"
              disabled={!selectedCount}
              onClick={() =>
                setWriteMenus((current) => {
                  const without = current.filter((r) => !group.includes(r));
                  const openInGroup = group.filter((r) => menus.includes(r));
                  return [...without, ...openInGroup];
                })
              }
            >
              All both
            </Button>
          </Stack>
        </Stack>
        <Stack spacing={1}>
          {group.map((route) => {
            const on = menus.includes(route);
            const level = writeMenus.includes(route) ? 'write' : 'read';
            return (
              <Box
                key={route}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr auto' },
                  gap: 1,
                  alignItems: 'center',
                  py: 0.5,
                  borderBottom: `1px solid ${tokens.border}`,
                }}
              >
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={on}
                      onChange={() => toggleMenu(route)}
                    />
                  }
                  label={
                    <Typography variant="body2">
                      {STAFF_MENU_LABELS[route] || route}
                    </Typography>
                  }
                />
                {on ? (
                  <RadioGroup
                    row
                    value={level}
                    onChange={(e) =>
                      setMenuLevel(route, e.target.value as 'read' | 'write')
                    }
                  >
                    <FormControlLabel
                      value="read"
                      control={<Radio size="small" />}
                      label={<Typography variant="caption">Read only</Typography>}
                    />
                    <FormControlLabel
                      value="write"
                      control={<Radio size="small" />}
                      label={
                        <Typography variant="caption">Both (Read + Write)</Typography>
                      }
                    />
                  </RadioGroup>
                ) : null}
              </Box>
            );
          })}
        </Stack>
      </Box>
    );
  };

  if (!user) return null;
  const active = user.accessEnabled !== false;

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>Manage person</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ mt: 1 }}>
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              Profile
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label="Name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  disabled={!canWrite}
                  error={nameInvalid}
                  helperText={nameInvalid ? 'At least 2 characters' : undefined}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label="Mobile"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={!canWrite}
                  error={phoneInvalid}
                  helperText={
                    phoneInvalid
                      ? '10-digit Indian mobile (starts with 6-9)'
                      : undefined
                  }
                  inputProps={{ inputMode: 'tel', maxLength: 14 }}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  label="Email (they sign in with this)"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={!canEditEmail}
                  error={emailInvalid}
                  helperText={
                    emailInvalid
                      ? 'Enter a valid email address'
                      : isSelf && canWrite
                        ? 'Ask another super admin to change your own email'
                        : emailChanged
                          ? 'They sign in again with the new email. The password stays the same.'
                          : undefined
                  }
                  fullWidth
                  size="small"
                  inputProps={{ inputMode: 'email', autoCapitalize: 'none', autoComplete: 'off' }}
                  InputProps={{
                    endAdornment: email.includes('@') ? null : (
                      <InputAdornment position="end">{COMPANY_DOMAIN}</InputAdornment>
                    ),
                  }}
                />
              </Grid>
            </Grid>
          </Box>

          <Alert severity="info" sx={{ py: 0.75 }}>
            Passwords are stored hashed and cannot be shown. Set a new temporary
            password below and share it with them securely.
          </Alert>

          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              Role and access
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <JobRoleField
                  label="Job role"
                  value={jobRole}
                  disabled={!canWrite}
                  helperText="Picking a role fills in the access below. You can change it."
                  onPick={(next) => {
                    setJobRole(next?.title || '');
                    if (!next || isSelf || !allowedRoles.includes(next.usertype)) return;
                    changeUsertype(next.usertype);
                    if (next.crmRole) setCrmRole(next.crmRole);
                  }}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <LoginAccessField
                  value={usertype}
                  options={allowedRoles}
                  disabled={isSelf || !canWrite}
                  onChange={changeUsertype}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl size="small" fullWidth>
                  <InputLabel id="manage-dept">Department</InputLabel>
                  <Select
                    labelId="manage-dept"
                    label="Department"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                  >
                    {USER_DEPARTMENTS.map((value) => (
                      <MenuItem key={value} value={value}>
                        {DEPARTMENT_LABELS[value as UserDepartment]}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              {usertype === 'sales' ? (
                <Grid item xs={12}>
                  <CrmLevelField
                    value={crmRole}
                    onChange={setCrmRole}
                    helperText={
                      <>
                        Projects and manager are set in{' '}
                        <Link to={`/crm/settings?person=${user._id}`} style={{ color: 'inherit' }}>
                          CRM Settings
                        </Link>
                        .
                      </>
                    }
                  />
                </Grid>
              ) : null}
            </Grid>
          </Box>

          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
              Desk login
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
              Choose Admin, Sales CRM, or both. Controls which login desk they may open.
            </Typography>
            <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={desks.includes('admin')}
                    onChange={() => toggleDesk('admin')}
                  />
                }
                label="Admin panel"
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={desks.includes('crm')}
                    onChange={() => toggleDesk('crm')}
                  />
                }
                label="Sales CRM"
              />
            </Stack>
            {!desks.length && (
              <Typography variant="caption" color="error">
                Pick at least one desk.
              </Typography>
            )}
            {usertype === 'marketing' ? (
              <Box sx={{ mt: 1 }}>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={marketingHead}
                      onChange={(e) => setMarketingHead(e.target.checked)}
                    />
                  }
                  label="Marketing head"
                />
                <Typography variant="caption" color="text.secondary" display="block">
                  Sees every marketing person's leads on Branding and Marketing (My list / All). Never a salesperson's book.
                </Typography>
              </Box>
            ) : null}
          </Box>

          <Divider />

          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
              Screen menus
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
              Role sets the starting list. Turn on custom to pick screens, then choose Read
              only or Both (Read + Write) for each tab (CEO included). Both means they can
              view and edit. Desk login above still controls which login they may open.
              After you save, they must sign out and sign in again.
            </Typography>
            <FormControlLabel
              control={
                <Switch
                  checked={useCustomMenus}
                  onChange={(e) => {
                    const on = e.target.checked;
                    setUseCustomMenus(on);
                    if (!on) {
                      const next =
                        roleDefaults === null
                          ? [...STAFF_MENU_ROUTES]
                          : [...roleDefaults];
                      setMenus(next);
                      setWriteMenus(defaultWriteRoutesForRole(usertype, next));
                    }
                  }}
                />
              }
              label="Customise screens (override role defaults)"
            />
            {!useCustomMenus ? (
              <Alert severity="info" sx={{ mt: 1, py: 0.5 }}>
                Role defaults for {ROLE_LABELS[usertype]}
                {roleDefaults === null
                  ? ': all screens (Both: Read + Write)'
                  : roleDefaults.length
                    ? `: ${roleDefaults.map((r) => STAFF_MENU_LABELS[r] || r).join(', ')}${
                        usertype === 'ceo' ? ' (Read only)' : ' (Both: Read + Write)'
                      }`
                    : ' (no staff menus)'}
              </Alert>
            ) : (
              <Stack spacing={1.5} sx={{ mt: 1.5 }}>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => {
                      const next =
                        roleDefaults === null
                          ? [...STAFF_MENU_ROUTES]
                          : [...roleDefaults];
                      setMenus(next);
                      setWriteMenus(defaultWriteRoutesForRole(usertype, next));
                    }}
                  >
                    Load full role defaults
                  </Button>
                  <Button
                    size="small"
                    onClick={() => {
                      const next = [...STAFF_MENU_ROUTES];
                      setMenus(next);
                      setWriteMenus(defaultWriteRoutesForRole(usertype, next));
                    }}
                  >
                    Select every screen
                  </Button>
                  <Button
                    size="small"
                    onClick={() => {
                      setMenus([]);
                      setWriteMenus([]);
                    }}
                  >
                    Clear all
                  </Button>
                </Stack>
                {renderMenuGroup(
                  'Admin panel',
                  'Office screens in the admin app',
                  ADMIN_ROUTES_LIST,
                )}
                {renderMenuGroup(
                  'Sales CRM',
                  'Each CRM screen: Read only = view, Both = view and save. Tick only "desk login + My Day" to let their CRM seat decide the rest',
                  CRM_ROUTES_LIST,
                )}
                {!desks.includes('admin') &&
                  menus.some((r) => (ADMIN_ROUTES_LIST as string[]).includes(r)) && (
                    <Alert severity="warning" sx={{ py: 0.5 }}>
                      Admin screens are ticked, but Admin desk login is off above. They
                      will not reach those screens until Admin desk is enabled.
                    </Alert>
                  )}
                {!desks.includes('crm') && menus.includes('/crm') && (
                  <Alert severity="warning" sx={{ py: 0.5 }}>
                    Sales CRM is ticked, but CRM desk login is off above. Enable Sales
                    CRM under Desk login to let them open it.
                  </Alert>
                )}
              </Stack>
            )}
          </Box>

          {canPickLeads ? (
            <>
              <Divider />
              <Box>
                <Typography id="lead-scope-title" variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
                  Which leads can they see
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                  Works on every screen that shows leads, and starts as soon as you save.
                </Typography>
                <RadioGroup
                  aria-labelledby="lead-scope-title"
                  value={leadScope}
                  onChange={(e) => setLeadScope(e.target.value as LeadScope)}
                >
                  {LEAD_SCOPE_OPTIONS.map((option) => (
                    <FormControlLabel
                      key={option.value}
                      value={option.value}
                      disabled={!canWrite}
                      control={<Radio size="small" />}
                      sx={{ alignItems: 'flex-start', mb: 0.5 }}
                      label={
                        <Box sx={{ pt: 0.875 }}>
                          <Typography variant="body2">{option.label}</Typography>
                          <Typography variant="caption" color="text.secondary" display="block">
                            {option.hint}
                          </Typography>
                        </Box>
                      }
                    />
                  ))}
                </RadioGroup>
              </Box>
            </>
          ) : null}

          {canWrite ? <Divider /> : null}

          {canWrite ? (
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
              Set temporary password
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
              Current password cannot be shown (stored hashed). Type a new one below and share it with them.
            </Typography>
            <Typography
              component="label"
              htmlFor="manage-new-password"
              variant="body2"
              sx={{ fontWeight: 600, display: 'block', mb: 0.75 }}
            >
              New password
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="flex-start">
              <TextField
                id="manage-new-password"
                size="small"
                type={showPassword ? 'text' : 'password'}
                value={nextPassword}
                onChange={(e) => setNextPassword(e.target.value)}
                placeholder="At least 6 characters"
                helperText="Minimum 6 characters. Share it with them directly."
                error={nextPassword.length > 0 && nextPassword.length < 6}
                disabled={isSelf}
                fullWidth
                autoComplete="new-password"
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        edge="end"
                        size="small"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword((v) => !v)}
                        disabled={isSelf}
                      >
                        {showPassword ? (
                          <VisibilityOff fontSize="small" />
                        ) : (
                          <Visibility fontSize="small" />
                        )}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
                sx={{
                  '& .MuiOutlinedInput-root': { borderRadius: 2 },
                  '& input': {
                    WebkitTextFillColor: 'inherit',
                    boxShadow: '0 0 0 1000px transparent inset',
                  },
                }}
              />
              <Button
                variant="outlined"
                disabled={isSelf || nextPassword.length < 6 || passwordMutation.isPending}
                onClick={() => passwordMutation.mutate()}
                sx={{ whiteSpace: 'nowrap', mt: { sm: 0.25 } }}
              >
                {passwordMutation.isPending ? 'Saving…' : 'Save password'}
              </Button>
            </Stack>
          </Box>
          ) : null}

          {canWrite ? <Divider /> : null}

          {canWrite ? (
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Button
                size="small"
                disabled={isSelf || signInMutation.isPending}
                onClick={() => signInMutation.mutate(!active)}
              >
                {active ? 'Remove sign-in' : 'Restore sign-in'}
              </Button>
              <Button
                size="small"
                color="error"
                disabled={isSelf}
                onClick={() => {
                  onClose();
                  onRequestDelete(user);
                }}
              >
                Delete account
              </Button>
            </Stack>
          ) : null}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={saveMutation.isPending}>
          {canWrite ? 'Cancel' : 'Close'}
        </Button>
        {canWrite ? (
          <Button
            variant="contained"
            onClick={() => saveMutation.mutate()}
            disabled={
              saveMutation.isPending ||
              !desks.length ||
              nameInvalid ||
              phoneInvalid ||
              (emailChanged && emailInvalid) ||
              displayName.trim().length < 2 ||
              !/^[6-9][0-9]{9}$/.test(phoneDigits) ||
              (useCustomMenus && menus.length === 0)
            }
            sx={{
              bgcolor: tokens.gold,
              color: tokens.black,
              '&:hover': { bgcolor: tokens.goldDark },
            }}
          >
            {saveMutation.isPending ? 'Saving…' : 'Save changes'}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
};

export default UserManageModal;
