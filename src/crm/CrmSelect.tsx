import React from 'react';
import { ThemeProvider } from '@mui/material/styles';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import { deskMui } from './crmMuiTheme';

export type CrmSelectOption = { value: string; label: string; disabled?: boolean };

/**
 * The CRM dropdown: MUI Select on the desk's dark and gold theme, so its open list matches the
 * search fields instead of the browser's own grey menu. Label it with `labelledBy` (id of the
 * visible label) or `ariaLabel`.
 */
const CrmSelect: React.FC<{
  value: string;
  onChange: (next: string) => void;
  options: CrmSelectOption[];
  disabled?: boolean;
  id?: string;
  labelledBy?: string;
  ariaLabel?: string;
  /** Shown when value is '' and no option has value ''. */
  placeholder?: string;
}> = ({ value, onChange, options, disabled, id, labelledBy, ariaLabel, placeholder }) => {
  const hasEmpty = options.some((o) => o.value === '');
  return (
    <ThemeProvider theme={deskMui}>
      <Select
        size="small"
        fullWidth
        value={value}
        displayEmpty
        disabled={disabled}
        onChange={(e) => onChange(String(e.target.value))}
        IconComponent={ExpandMoreRoundedIcon}
        labelId={labelledBy}
        inputProps={{ id, 'aria-label': ariaLabel }}
        renderValue={(v) => {
          const hit = options.find((o) => o.value === v);
          if (hit) return hit.label;
          return <span style={{ color: '#8B939F' }}>{placeholder || 'Choose'}</span>;
        }}
        MenuProps={{ PaperProps: { style: { maxHeight: 340 } } }}
      >
        {!hasEmpty && placeholder && value === '' ? (
          <MenuItem value="" disabled>
            {placeholder}
          </MenuItem>
        ) : null}
        {options.map((o) => (
          <MenuItem key={o.value || 'empty'} value={o.value} disabled={o.disabled}>
            {o.label}
          </MenuItem>
        ))}
      </Select>
    </ThemeProvider>
  );
};

export default CrmSelect;
