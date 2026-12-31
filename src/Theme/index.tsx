import { createTheme } from "@mui/material/styles";
import { tokens } from "./tokens";

const {
  bg,
  border,
  gold,
  goldHover,
  goldSoft,
  hover,
  input,
  panel,
  panelAlt,
  text,
  textMuted,
  topbar,
} = tokens;

/**
 * Forms in modals and side panels: the label stays above its field, at full size, and the
 * outline is a whole box. A label inside the field shrinks once filled and reads like a value.
 * Same look as ResumeBankTheme. Full-page forms add it to their own box; filter rows keep the compact label.
 */
export const labelsAbove = {
  "& .MuiInputLabel-root": {
    position: "static",
    transform: "none",
    maxWidth: "100%",
    marginBottom: "6px",
    fontSize: "13px",
    lineHeight: 1.35,
    fontWeight: 600,
    color: text,
    whiteSpace: "normal",
    overflow: "visible",
    pointerEvents: "auto",
    "&.Mui-focused": { color: goldHover },
    "&.Mui-error": { color: tokens.dangerText },
    "&.Mui-disabled": { color: textMuted },
  },
  "& .MuiInputLabel-asterisk": { color: tokens.dangerText },
  "& .MuiOutlinedInput-root": { backgroundColor: tokens.fieldWell },
  "& .MuiOutlinedInput-notchedOutline": { top: 0, "& legend": { display: "none" } },
  // MUI hides these hints while a label sits inside the field. Ours never does.
  "& .MuiInputLabel-root + .MuiInputBase-root .MuiInputBase-input::placeholder": {
    opacity: "0.8 !important",
  },
  "& .MuiSelect-select > .notranslate::after": { content: '"Choose"', color: textMuted },
} as const;

/** Team RW admin: one dark surface system across every route. */
export const theme = createTheme({
  palette: {
    mode: "dark",
    primary: {
      main: gold,
      light: goldHover,
      dark: tokens.gold,
      contrastText: bg,
    },
    secondary: {
      main: panelAlt,
      light: hover,
      dark: bg,
      contrastText: text,
    },
    warning: {
      main: tokens.warningText,
      light: tokens.warningSoft,
      dark: tokens.warning,
      contrastText: bg,
    },
    info: {
      main: tokens.infoText,
      contrastText: bg,
    },
    success: {
      main: tokens.successText,
      contrastText: bg,
    },
    error: {
      main: tokens.dangerText,
      contrastText: bg,
    },
    text: {
      primary: text,
      secondary: textMuted,
    },
    divider: border,
    background: {
      default: bg,
      paper: panel,
    },
    common: {
      black: bg,
      white: text,
    },
  },
  typography: {
    fontFamily: "Gilroy, Poppins, sans-serif",
    button: { textTransform: "none", fontSize: "13px", fontWeight: 650 },
    h1: { fontSize: "30px", color: text },
    h2: { fontSize: "26px", color: text },
    h3: { fontSize: "24px", color: text },
    h4: { fontSize: "22px", color: text },
    h5: { fontSize: "20px", color: text },
    h6: { fontSize: "18px", color: text, fontWeight: 650 },
    subtitle1: { fontSize: "16px", color: text },
    subtitle2: { fontSize: "14px", color: textMuted },
    body1: { fontSize: "15px", color: text },
    body2: { fontSize: "14px", color: textMuted },
    caption: { fontSize: "12px", color: textMuted },
    overline: { fontSize: "10px", color: textMuted, letterSpacing: "0.12em" },
  },
  shape: { borderRadius: 10 },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: bg,
          color: text,
          colorScheme: "dark",
        },
        "input, select, textarea": {
          colorScheme: "dark",
        },
        "*:focus-visible": {
          outline: `2px solid ${gold}`,
          outlineOffset: 2,
        },
        "@supports not selector(:focus-visible)": {
          "*:focus": { outline: `2px solid ${gold}`, outlineOffset: 2 },
        },
        "::selection": {
          backgroundColor: goldSoft,
          color: text,
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundColor: topbar,
          color: text,
          boxShadow: "none",
          borderBottom: `1px solid ${border}`,
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          fontFamily: "Gilroy, Poppins, sans-serif",
          fontSize: "14px",
          fontWeight: 650,
          borderRadius: "10px",
          minHeight: 38,
          padding: "8px 18px",
        },
        contained: {
          color: bg,
          backgroundColor: gold,
          boxShadow: "none",
          "&:hover": {
            backgroundColor: goldHover,
            color: bg,
            boxShadow: "0 4px 14px rgba(195,155,83,0.18)",
          },
          "&.Mui-disabled": {
            color: "rgba(245,242,236,0.35)",
            backgroundColor: "rgba(195,155,83,0.28)",
          },
        },
        containedPrimary: { color: bg },
        containedSecondary: {
          color: text,
          backgroundColor: panelAlt,
          border: `1px solid ${border}`,
          "&:hover": { backgroundColor: hover, color: text, borderColor: gold },
        },
        containedError: {
          color: text,
          backgroundColor: tokens.danger,
          "&:hover": { backgroundColor: tokens.dangerText, color: bg },
        },
        containedSuccess: {
          color: text,
          backgroundColor: tokens.success,
          "&:hover": { backgroundColor: tokens.successText, color: bg },
        },
        outlined: {
          color: text,
          border: `1px solid ${border}`,
          backgroundColor: "transparent",
          "&:hover": {
            border: `1px solid ${gold}`,
            backgroundColor: goldSoft,
            color: goldHover,
          },
        },
        outlinedPrimary: { color: text, borderColor: border },
        outlinedError: {
          color: tokens.dangerText,
          border: `1px solid ${tokens.danger}`,
          "&:hover": {
            border: `1px solid ${tokens.danger}`,
            backgroundColor: tokens.dangerSoft,
            color: tokens.dangerText,
          },
        },
        text: {
          color: text,
          "&:hover": { backgroundColor: goldSoft, color: goldHover },
        },
        textError: {
          color: tokens.dangerText,
          "&:hover": { backgroundColor: tokens.dangerSoft, color: tokens.dangerText },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          color: textMuted,
          "&:hover": { backgroundColor: hover, color: goldHover },
        },
        colorPrimary: { color: gold },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 600, color: text, backgroundColor: panelAlt },
        colorPrimary: { backgroundColor: panelAlt, color: text },
        colorSuccess: { backgroundColor: tokens.successSoft, color: tokens.successText },
        colorError: { backgroundColor: tokens.dangerSoft, color: tokens.dangerText },
        colorWarning: { backgroundColor: tokens.warningSoft, color: tokens.warningText },
        colorInfo: { backgroundColor: tokens.infoSoft, color: tokens.infoText },
        outlinedPrimary: { borderColor: border, color: gold },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: "none",
          fontWeight: 600,
          color: textMuted,
          "&.Mui-selected": { color: gold },
        },
      },
    },
    MuiTabs: {
      styleOverrides: { indicator: { backgroundColor: gold } },
    },
    MuiLink: {
      styleOverrides: { root: { color: goldHover } },
    },
    MuiCheckbox: {
      styleOverrides: {
        root: {
          color: "rgba(245,242,236,0.3)",
          "&.Mui-checked": { color: gold },
        },
      },
    },
    MuiRadio: {
      styleOverrides: {
        root: {
          color: "rgba(245,242,236,0.3)",
          "&.Mui-checked": { color: gold },
        },
      },
    },
    MuiSwitch: {
      styleOverrides: {
        switchBase: {
          "&.Mui-checked": { color: gold },
          "&.Mui-checked + .MuiSwitch-track": { backgroundColor: gold },
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: { backgroundColor: hover },
        bar: { backgroundColor: gold },
      },
    },
    MuiCircularProgress: {
      styleOverrides: { root: { color: gold } },
    },
    MuiPaginationItem: {
      styleOverrides: {
        root: {
          color: textMuted,
          borderColor: border,
          "&.Mui-selected": {
            color: bg,
            backgroundColor: gold,
            "&:hover": { backgroundColor: goldHover },
          },
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          fontFamily: "Gilroy, Poppins, sans-serif",
          "& fieldset": { borderRadius: "10px" },
        },
      },
    },
    MuiInput: {
      styleOverrides: {
        root: { color: text },
        input: { color: text, "&::placeholder": { color: textMuted, opacity: 0.75 } },
      },
    },
    MuiFilledInput: {
      styleOverrides: {
        root: {
          backgroundColor: input,
          "&:hover": { backgroundColor: input },
          "&.Mui-focused": { backgroundColor: input },
          "&::before": { borderBottomColor: border },
          "&::after": { borderBottomColor: gold },
        },
        input: { color: text, "&::placeholder": { color: textMuted, opacity: 0.75 } },
      },
    },
    MuiNativeSelect: {
      styleOverrides: {
        icon: { color: textMuted },
        select: { backgroundColor: input, color: text },
      },
    },
    MuiSelect: {
      defaultProps: {
        // Transparent backdrop: outside click closes, page still visible/scrollable.
        // Never use hideBackdrop: true — that leaves the list stuck open.
        MenuProps: {
          disableScrollLock: true,
          slotProps: {
            backdrop: {
              invisible: true,
              sx: { backgroundColor: 'transparent', opacity: 1 },
            },
          },
        },
      },
      styleOverrides: { outlined: { color: text } },
    },
    MuiAutocomplete: {
      defaultProps: {
        // Popper list: closes on outside click / Escape; page keeps scrolling.
        openOnFocus: false,
        clearOnBlur: true,
        selectOnFocus: true,
        handleHomeEndKeys: true,
        autoHighlight: true,
        slotProps: {
          popper: {
            placement: 'bottom-start',
          },
        },
      },
      styleOverrides: {
        paper: {
          backgroundColor: tokens.menu,
          border: `1px solid ${tokens.borderStrong}`,
          borderRadius: '10px',
          boxShadow: tokens.shadow,
        },
        option: {
          fontSize: '13px',
          minHeight: 36,
        },
        listbox: {
          padding: '4px 0',
          maxHeight: 280,
        },
        tag: {
          backgroundColor: panelAlt,
          color: text,
          border: `1px solid ${border}`,
        },
      },
    },
    MuiAccordion: {
      styleOverrides: {
        root: {
          backgroundColor: panel,
          backgroundImage: "none",
          border: `1px solid ${border}`,
          borderRadius: "12px !important",
          boxShadow: "none",
          "&:before": { display: "none" },
          "&.Mui-expanded": { margin: 0 },
        },
      },
    },
    MuiAccordionSummary: {
      styleOverrides: {
        root: {
          minHeight: 52,
          paddingLeft: 16,
          paddingRight: 16,
          "&.Mui-expanded": { minHeight: 52 },
        },
        content: {
          alignItems: "center",
          margin: "12px 0",
          "&.Mui-expanded": { margin: "12px 0" },
        },
        expandIconWrapper: { color: textMuted },
      },
    },
    MuiAccordionDetails: {
      styleOverrides: {
        root: {
          paddingLeft: 16,
          paddingRight: 16,
          paddingTop: 0,
          paddingBottom: 16,
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          fontFamily: "Gilroy, Poppins, sans-serif",
          color: textMuted,
          "&.Mui-focused": { color: gold },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        input: {
          fontFamily: "Gilroy, Poppins, sans-serif",
          fontSize: "15px",
          color: text,
          "@media (max-width:600px)": { fontSize: "16px" },
        },
        notchedOutline: { borderColor: tokens.fieldBorder },
        root: {
          background: input,
          transition: "box-shadow 0.15s ease",
          "&:hover:not(.Mui-disabled) .MuiOutlinedInput-notchedOutline": {
            borderColor: tokens.fieldBorderHover,
          },
          "&.Mui-focused": { boxShadow: `0 0 0 3px ${goldSoft}` },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline, &.Mui-focused:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: gold,
            borderWidth: 1.5,
          },
          "&.Mui-error .MuiOutlinedInput-notchedOutline, &.Mui-error:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: tokens.dangerText,
          },
          "&.Mui-disabled .MuiOutlinedInput-notchedOutline": { borderColor: border },
        },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          fontFamily: "Gilroy, Poppins, sans-serif",
          color: text,
          fontSize: "14px",
          "&.Mui-selected": { backgroundColor: goldSoft },
          "&.Mui-selected:hover": { backgroundColor: goldSoft },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
          color: text,
          backgroundColor: panel,
        },
        outlined: {
          borderColor: border,
          backgroundColor: panelAlt,
        },
        elevation1: { boxShadow: tokens.shadow },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          boxShadow: tokens.shadowSoft,
          borderRadius: "12px",
          border: `1px solid ${border}`,
          backgroundColor: panel,
        },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          backgroundColor: panelAlt,
          "& .MuiTableCell-head": {
            color: text,
            fontWeight: 700,
            borderBottom: `1px solid ${border}`,
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderColor: border,
          color: text,
          fontSize: "13px",
          padding: "12px 16px",
          "@media (max-width:600px)": {
            padding: "10px 12px",
            fontSize: "12px",
            whiteSpace: "nowrap",
          },
        },
      },
    },
    MuiTableContainer: {
      styleOverrides: { root: { WebkitOverflowScrolling: "touch" } },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          transition: "background-color 0.15s ease",
          "&:hover": { backgroundColor: hover },
        },
      },
    },
    MuiTableSortLabel: {
      styleOverrides: {
        root: {
          color: textMuted,
          "&:hover": { color: gold },
          "&.Mui-active": { color: `${gold} !important` },
        },
        icon: { color: `${goldHover} !important` },
      },
    },
    MuiTablePagination: {
      styleOverrides: {
        root: { borderTop: `1px solid ${border}`, color: textMuted },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        // Side panels open over the top bar, or their own title and close button hide behind it.
        root: { "&.MuiDrawer-modal:has(> .MuiDrawer-paperAnchorRight)": { zIndex: 1300 } },
        paper: { borderColor: border, backgroundColor: panel, ...labelsAbove },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: "16px",
          border: `1px solid ${border}`,
          backgroundColor: panel,
          boxShadow: tokens.shadowStrong,
          backgroundImage: "none",
          ...labelsAbove,
        },
      },
    },
    MuiBackdrop: {
      styleOverrides: {
        root: { backgroundColor: 'rgba(0,0,0,0.72)' },
        // Menu / Select use invisible — force fully clear (no grey wash).
        invisible: {
          backgroundColor: 'transparent',
          opacity: '1 !important',
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: { fontWeight: 700, fontSize: "18px", color: text, padding: "20px 24px 8px" },
      },
    },
    MuiDialogContent: {
      styleOverrides: { root: { padding: "12px 24px 4px" } },
    },
    MuiDialogActions: {
      styleOverrides: { root: { padding: "16px 24px 20px", gap: "8px" } },
    },
    MuiPopover: {
      defaultProps: {
        disableScrollLock: true,
        slotProps: {
          backdrop: {
            invisible: true,
            sx: { backgroundColor: 'transparent', opacity: 1 },
          },
        },
      },
      styleOverrides: {
        paper: {
          backgroundColor: tokens.menu,
          boxShadow: tokens.shadow,
          borderRadius: "12px",
          border: `1px solid ${tokens.borderStrong}`,
        },
      },
    },
    MuiMenu: {
      defaultProps: {
        disableScrollLock: true,
        // Transparent backdrop: outside click closes; no grey wash over the page.
        slotProps: {
          backdrop: {
            invisible: true,
            sx: { backgroundColor: 'transparent', opacity: 1 },
          },
        },
      },
      styleOverrides: {
        paper: {
          backgroundColor: tokens.menu,
          borderRadius: "12px",
          border: `1px solid ${tokens.borderStrong}`,
          boxShadow: tokens.shadow,
        },
      },
    },
    MuiModal: {
      defaultProps: {
        disableScrollLock: true,
      },
    },
    MuiFormLabel: {
      styleOverrides: {
        root: {
          fontFamily: "Gilroy, Poppins, sans-serif",
          color: textMuted,
          "&.Mui-focused": { color: gold },
        },
      },
    },
    MuiFormControlLabel: {
      styleOverrides: { label: { color: text } },
    },
    MuiFormHelperText: {
      styleOverrides: { root: { marginLeft: "2px", fontSize: "11.5px" } },
    },
    MuiInputBase: {
      styleOverrides: {
        input: { "&::placeholder": { color: textMuted, opacity: 0.75 } },
      },
    },
    MuiSkeleton: {
      styleOverrides: {
        root: { backgroundColor: tokens.overlay, borderRadius: "8px" },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: panelAlt,
          color: text,
          fontSize: "11.5px",
          borderRadius: "8px",
          border: `1px solid ${border}`,
          padding: "6px 10px",
          boxShadow: tokens.shadow,
        },
        arrow: { color: panelAlt },
      },
    },
    MuiTypography: {
      styleOverrides: { root: { fontFamily: "Gilroy, Poppins, sans-serif" } },
    },
    MuiAlert: {
      styleOverrides: {
        standardInfo: { backgroundColor: tokens.infoSoft, color: text },
        standardSuccess: { backgroundColor: tokens.successSoft, color: text },
        standardWarning: { backgroundColor: tokens.warningSoft, color: text },
        standardError: { backgroundColor: tokens.dangerSoft, color: text },
      },
    },
  },
});
