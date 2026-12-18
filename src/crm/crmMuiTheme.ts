import { createTheme } from '@mui/material/styles';

/** Dark + gold MUI theme for inputs on the Sales CRM desk. */
export const deskMui = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#C5A46D' },
    background: { paper: '#14181F', default: '#0F1217' },
    text: { primary: '#ECEEF2', secondary: '#8B939F' },
    divider: '#262B33',
  },
  shape: { borderRadius: 6 },
  typography: { fontFamily: 'inherit', fontSize: 13 },
  components: {
    MuiInputBase: {
      // Field wrappers style their label in capitals; inputs must not inherit that.
      styleOverrides: { root: { textTransform: 'none', letterSpacing: 'normal', fontWeight: 400 } },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          background: '#1A1F27',
          '& fieldset': { borderColor: '#262B33' },
          '&:hover fieldset': { borderColor: '#C5A46D' },
          '&.Mui-focused fieldset': { borderColor: '#C5A46D' },
        },
        input: { padding: '8px 10px', fontSize: 13 },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          height: 24,
          background: '#1A1F27',
          border: '1px solid #262B33',
          color: '#ECEEF2',
          borderRadius: 6,
        },
        deleteIcon: { color: '#8B939F', fontSize: 16 },
      },
    },
    MuiSelect: {
      styleOverrides: {
        select: { padding: '8px 12px', fontSize: 13, minHeight: 'auto' },
        icon: { color: '#8B939F', right: 8 },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          marginTop: 4,
          background: '#14181F',
          backgroundImage: 'none',
          border: '1px solid #343B46',
          boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
        },
        list: { padding: 4 },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          fontSize: 13,
          minHeight: 36,
          borderRadius: 4,
          '&:hover': { background: '#1A1F27' },
          '&.Mui-selected': { background: 'rgba(197, 164, 109, 0.14)', color: '#D8B982', fontWeight: 600 },
          '&.Mui-selected:hover': { background: 'rgba(197, 164, 109, 0.2)' },
          '&.Mui-focusVisible': { background: '#1A1F27' },
        },
      },
    },
    MuiAutocomplete: {
      styleOverrides: {
        paper: { background: '#14181F', border: '1px solid #262B33' },
        option: { fontSize: 13 },
        listbox: { padding: 4 },
      },
    },
  },
});
