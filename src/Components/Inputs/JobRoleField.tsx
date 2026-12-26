import React from 'react';
import Autocomplete, { createFilterOptions } from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';
import { roleFromTitle, roleKey, useJobRoles, type JobRole } from '../../utils/jobRoles';

type Option = JobRole & { typed?: boolean };
const filter = createFilterOptions<Option>({ stringify: (o) => `${o.title} ${o.group}` });

/**
 * Searchable job role list from our careers page. A role that is not listed can be typed and added.
 * Used by the CRM (its own dark theme, visible label outside) and by admin Users (MUI label).
 */
const JobRoleField: React.FC<{
  value: string;
  onPick: (role: JobRole | null) => void;
  /** CRM logins are sales logins, so its list shows sales roles only. */
  salesOnly?: boolean;
  label?: string;
  labelledBy?: string;
  helperText?: string;
  disabled?: boolean;
}> = ({ value, onPick, salesOnly, label, labelledBy, helperText, disabled }) => {
  const { roles, loading } = useJobRoles();
  const options: Option[] = salesOnly ? roles.filter((r) => r.usertype === 'sales') : roles;
  const current: Option | null = value
    ? options.find((o) => roleKey(o.title) === roleKey(value)) || roleFromTitle(value)
    : null;
  return (
    <Autocomplete<Option>
      size="small"
      fullWidth
      options={options}
      value={current}
      loading={loading}
      disabled={disabled}
      autoHighlight
      groupBy={salesOnly ? undefined : (o) => o.group}
      getOptionLabel={(o) => o.title}
      getOptionKey={(o) => `${o.typed ? 'new-' : ''}${o.title}`}
      isOptionEqualToValue={(a, b) => roleKey(a.title) === roleKey(b.title)}
      onChange={(_e, next) => onPick(next)}
      filterOptions={(all, state) => {
        const shown = filter(all, state);
        const text = state.inputValue.replace(/\s+/g, ' ').trim().slice(0, 80);
        if (text.length > 1 && !all.some((o) => roleKey(o.title) === roleKey(text))) {
          const guess = roleFromTitle(text, salesOnly ? 'Sales' : '');
          shown.push({ ...guess, group: 'Not in the list', typed: true });
        }
        return shown;
      }}
      renderOption={({ key, ...props }: React.HTMLAttributes<HTMLLIElement> & { key?: React.Key }, o) => (
        <li key={key ?? o.title} {...props}>
          {o.typed ? `Add “${o.title}”` : o.title}
        </li>
      )}
      loadingText="Loading roles…"
      noOptionsText="No matching role"
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          helperText={helperText}
          placeholder="Search a role"
          inputProps={{ ...params.inputProps, ...(labelledBy ? { 'aria-labelledby': labelledBy } : {}) }}
        />
      )}
    />
  );
};

export default JobRoleField;
