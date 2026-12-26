import React from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { CRM_ROLE_LABELS, CRM_ROLES } from '../../crm/crmRoles';
import { ROLE_LABELS, type UserRole } from '../../utils/roles';

/** Searchable access list for a login (Sales, Human resources, CEO and so on). */
export const LoginAccessField: React.FC<{
  value: UserRole;
  options: UserRole[];
  onChange: (next: UserRole) => void;
  disabled?: boolean;
  helperText?: string;
}> = ({ value, options, onChange, disabled, helperText }) => (
  <Autocomplete
    size="small"
    fullWidth
    disableClearable
    autoHighlight
    options={options}
    value={value}
    disabled={disabled}
    getOptionLabel={(role) => ROLE_LABELS[role] ?? role}
    onChange={(_e, next) => onChange(next)}
    noOptionsText="No matching access"
    renderInput={(params) => <TextField {...params} label="Access" helperText={helperText} />}
  />
);

const LEVEL_TEXT: Record<(typeof CRM_ROLES)[number], string> = {
  salesperson: 'own leads only',
  sales_manager: 'own and team’s leads',
  sales_team_lead: 'everyone’s leads on their projects',
  crm_admin: 'everyone’s leads, and CRM Settings',
};

/** Whose leads a sales login sees. Projects and manager are set in CRM Settings. */
export const CrmLevelField: React.FC<{
  value: string;
  onChange: (next: string) => void;
  helperText?: React.ReactNode;
}> = ({ value, onChange, helperText }) => (
  <TextField
    select
    size="small"
    fullWidth
    label="Sales CRM level"
    value={value || 'salesperson'}
    onChange={(e) => onChange(e.target.value)}
    helperText={helperText}
  >
    {CRM_ROLES.map((role) => (
      <MenuItem key={role} value={role}>
        {CRM_ROLE_LABELS[role]}: {LEVEL_TEXT[role]}
      </MenuItem>
    ))}
  </TextField>
);
