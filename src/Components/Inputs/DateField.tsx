import React from 'react';
import dayjs, { type Dayjs } from 'dayjs';
import 'dayjs/locale/en-gb';
import type { SxProps, Theme } from '@mui/material/styles';
import { ThemeProvider } from '@mui/material/styles';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import { deskMui } from '../../crm/crmMuiTheme';

/**
 * Themed date / date-time / month field for the whole admin app (MUI X pickers).
 * Takes and returns the same strings the old browser inputs used, so forms keep their state:
 * - date: YYYY-MM-DD
 * - datetime: YYYY-MM-DDTHH:mm (local time)
 * - month: YYYY-MM
 * Calendar popup on desktop, full-screen sheet on phones. Day-first display (14 Dec 2026).
 */

type Mode = 'date' | 'datetime' | 'month';

const STORE: Record<Mode, string> = {
  date: 'YYYY-MM-DD',
  datetime: 'YYYY-MM-DDTHH:mm',
  month: 'YYYY-MM',
};

const SHOW: Record<Mode, string> = {
  date: 'DD MMM YYYY',
  datetime: 'DD MMM YYYY, hh:mm A',
  month: 'MMM YYYY',
};

type Props = {
  /** Ties the label to the field (autofill and screen readers). */
  id?: string;
  mode?: Mode;
  label?: string;
  value: string;
  onChange: (next: string) => void;
  /** Earliest allowed, same string format as value. */
  min?: string;
  /** Latest allowed, same string format as value. */
  max?: string;
  disablePast?: boolean;
  disableFuture?: boolean;
  disabled?: boolean;
  required?: boolean;
  error?: boolean;
  helperText?: React.ReactNode;
  size?: 'small' | 'medium';
  fullWidth?: boolean;
  /** `crm` = dark desk look. */
  tone?: 'admin' | 'crm';
  sx?: SxProps<Theme>;
  /** Show a clear button (default on when not required). */
  clearable?: boolean;
};

/** The stored strings are ISO-shaped, which dayjs reads without extra plugins. */
function parse(raw: string | undefined): Dayjs | null {
  if (!raw) return null;
  const d = dayjs(raw);
  return d.isValid() ? d : null;
}

const DateField: React.FC<Props> = ({
  id,
  mode = 'date',
  label,
  value,
  onChange,
  min,
  max,
  disablePast,
  disableFuture,
  disabled,
  required,
  error,
  helperText,
  size = 'small',
  fullWidth = true,
  tone = 'admin',
  sx,
  clearable,
}) => {
  const current = parse(value);
  const emit = (next: Dayjs | null) => {
    if (!next || !next.isValid()) {
      onChange('');
      return;
    }
    onChange(next.format(STORE[mode]));
  };

  const common = {
    label,
    value: current,
    onChange: emit,
    disabled,
    disablePast,
    disableFuture,
    minDate: parse(min) ?? undefined,
    maxDate: parse(max) ?? undefined,
    format: SHOW[mode],
    slotProps: {
      textField: {
        id,
        size,
        fullWidth,
        required,
        error,
        helperText,
        sx,
      },
      field: { clearable: clearable ?? !required },
      actionBar: { actions: mode === 'datetime' ? (['clear', 'today', 'accept'] as const) : (['clear', 'today'] as const) },
    },
  };

  const picker =
    mode === 'datetime' ? (
      <DateTimePicker {...(common as any)} ampm timeSteps={{ minutes: 5 }} />
    ) : mode === 'month' ? (
      <DatePicker {...(common as any)} views={['year', 'month']} openTo="month" />
    ) : (
      <DatePicker {...(common as any)} />
    );

  const wrapped = (
    <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
      {picker}
    </LocalizationProvider>
  );

  return tone === 'crm' ? <ThemeProvider theme={deskMui}>{wrapped}</ThemeProvider> : wrapped;
};

export default DateField;
