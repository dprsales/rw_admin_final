import React from 'react';
import { ThemeProvider, createTheme, useTheme } from '@mui/material/styles';
import { KeyboardArrowDownRounded } from '@mui/icons-material';
import { tokens } from '../../Theme/tokens';

/**
 * One field style for the Resume bank screens, layered on the admin theme:
 * label above the field (no floating notch), 44px rounded inputs, gold focus ring,
 * rounded menus with a gold selected item. Pickers, selects and autocompletes all follow it.
 */
// px strings on purpose: in `sx`, bare numbers are multiplied by the theme radius / spacing.
const menuPaper = {
  marginTop: '6px',
  borderRadius: '14px',
  backgroundColor: tokens.panelAlt,
  backgroundImage: 'none',
  border: `1px solid ${tokens.borderStrong}`,
  boxShadow: '0 18px 40px rgba(0,0,0,0.45)',
  padding: '6px',
};

const menuItem = {
  borderRadius: '8px',
  margin: '2px 0',
  minHeight: 38,
  fontSize: 14,
  '&:hover': { backgroundColor: 'rgba(255,255,255,0.05)' },
  '&.Mui-selected, &[aria-selected="true"]': {
    backgroundColor: `${tokens.goldSoft} !important`,
    color: tokens.goldText,
    fontWeight: 600,
  },
  '&.Mui-focused, &.Mui-focusVisible': { backgroundColor: 'rgba(255,255,255,0.06)' },
};

export const ResumeBankTheme: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const outer = useTheme();
  const theme = React.useMemo(
    () =>
      createTheme(outer, {
        shape: { borderRadius: 12 },
        components: {
          MuiTextField: { defaultProps: { variant: 'outlined', InputLabelProps: { shrink: true } } },
          MuiFormControl: { styleOverrides: { root: { gap: 0 } } },
          MuiInputLabel: {
            defaultProps: { shrink: true },
            styleOverrides: {
              root: {
                position: 'relative',
                transform: 'none',
                marginBottom: 6,
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: '0.02em',
                color: tokens.textMuted,
                '&.Mui-focused': { color: tokens.goldText },
                '&.Mui-disabled': { color: tokens.textMuted, opacity: 0.7 },
              },
            },
          },
          MuiOutlinedInput: {
            defaultProps: { notched: false },
            styleOverrides: {
              root: {
                minHeight: 44,
                borderRadius: 12,
                backgroundColor: tokens.input,
                fontSize: 14,
                transition: 'box-shadow .18s ease, background-color .18s ease',
                '& .MuiOutlinedInput-notchedOutline': { borderColor: tokens.fieldBorder, top: 0, '& legend': { display: 'none' } },
                '&:hover:not(.Mui-disabled) .MuiOutlinedInput-notchedOutline': { borderColor: tokens.fieldBorderHover },
                '&.Mui-focused': { boxShadow: `0 0 0 4px ${tokens.goldSoft}`, backgroundColor: tokens.surfaceRaised },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: tokens.gold, borderWidth: 1 },
                '&.Mui-disabled': { backgroundColor: 'rgba(255,255,255,0.02)' },
                '& .MuiInputAdornment-root, & .MuiSvgIcon-root': { color: tokens.textMuted, transition: 'color .18s ease' },
                '&.Mui-focused .MuiInputAdornment-root, &.Mui-focused .MuiInputAdornment-root .MuiSvgIcon-root': { color: tokens.goldText },
                '&.MuiInputBase-multiline': { padding: '12px 14px' },
              },
              input: {
                padding: '11px 14px',
                '&::placeholder': { color: tokens.textMuted, opacity: 0.75 },
              },
              inputSizeSmall: { padding: '10px 12px' },
              adornedStart: { paddingLeft: 12 },
            },
          },
          MuiSelect: {
            defaultProps: {
              IconComponent: KeyboardArrowDownRounded,
              MenuProps: { PaperProps: { sx: menuPaper }, MenuListProps: { sx: { p: 0 } } },
            },
            styleOverrides: { icon: { right: 10 } },
          },
          MuiMenuItem: { styleOverrides: { root: menuItem } },
          MuiAutocomplete: {
            defaultProps: { popupIcon: <KeyboardArrowDownRounded />, noOptionsText: 'Nothing to pick yet' },
            styleOverrides: {
              paper: menuPaper,
              listbox: { padding: 0, '& .MuiAutocomplete-option': menuItem },
              noOptions: { fontSize: 13, color: tokens.textMuted, padding: '10px 12px' },
              inputRoot: { paddingTop: '3px !important', paddingBottom: '3px !important' },
            },
          },
          MuiPickersPopper: { styleOverrides: { paper: { ...menuPaper, padding: 0 } } },
          MuiButton: {
            styleOverrides: {
              root: { borderRadius: 10, textTransform: 'none', fontWeight: 600, minHeight: 40, paddingInline: 18 },
              contained: {
                color: '#14181F',
                background: `linear-gradient(180deg, ${tokens.goldHover} 0%, ${tokens.gold} 100%)`,
                boxShadow: '0 6px 16px rgba(195,155,83,0.25)',
                '&:hover': { background: tokens.goldHover, boxShadow: '0 8px 20px rgba(195,155,83,0.32)' },
                '&.Mui-disabled': { background: 'rgba(255,255,255,0.08)', boxShadow: 'none' },
              },
              outlined: { borderColor: tokens.borderStrong, color: tokens.text, '&:hover': { borderColor: tokens.gold, backgroundColor: tokens.goldSoft } },
            },
          },
          MuiIconButton: { styleOverrides: { root: { borderRadius: 10, '&:hover': { backgroundColor: 'rgba(255,255,255,0.06)', color: tokens.goldText } } } },
          MuiChip: { styleOverrides: { root: { borderRadius: 8, fontWeight: 500 } } },
          MuiDialog: {
            styleOverrides: {
              paper: { borderRadius: 20, backgroundColor: tokens.panel, backgroundImage: 'none', border: `1px solid ${tokens.border}` },
            },
          },
          MuiTooltip: { styleOverrides: { tooltip: { borderRadius: 8, backgroundColor: tokens.panelAlt, border: `1px solid ${tokens.border}`, fontSize: 12 } } },
        },
      }),
    [outer],
  );
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
};

/** A page section: gold eyebrow line and title, soft raised surface, no heavy box. */
export const Panel: React.FC<{
  eyebrow?: string;
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ eyebrow, title, action, children, className = '' }) => (
  <section
    className={`tw-relative tw-overflow-hidden tw-rounded-[18px] tw-p-5 sm:tw-p-6 ${className}`}
    style={{
      background: `linear-gradient(180deg, rgba(255,255,255,0.025) 0%, rgba(255,255,255,0) 120px), ${tokens.panel}`,
      boxShadow: `inset 0 1px 0 rgba(255,255,255,0.05), 0 0 0 1px ${tokens.border}`,
    }}
  >
    {(eyebrow || title || action) && (
      <header className="tw-mb-5 tw-flex tw-flex-wrap tw-items-end tw-justify-between tw-gap-3">
        <div>
          {eyebrow && (
            <div className="tw-mb-1 tw-flex tw-items-center tw-gap-2 tw-text-[11px] tw-font-bold tw-uppercase tw-tracking-[0.14em]" style={{ color: tokens.goldText }}>
              <span className="tw-inline-block tw-h-px tw-w-5" style={{ background: tokens.gold }} />
              {eyebrow}
            </div>
          )}
          {title && <h2 className="tw-m-0 tw-text-[17px] tw-font-semibold" style={{ color: tokens.text }}>{title}</h2>}
        </div>
        {action}
      </header>
    )}
    {children}
  </section>
);
