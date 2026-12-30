import React from 'react';
import Dialog from '@mui/material/Dialog';
import { ThemeProvider } from '@mui/material/styles';
import { deskMui } from './crmMuiTheme';

export const DeskDialog: React.FC<{
  title: string;
  sub?: string;
  onClose: () => void;
  busy?: boolean;
  children: React.ReactNode;
}> = ({ title, sub, onClose, busy, children }) => (
  <ThemeProvider theme={deskMui}>
    <Dialog
      open
      fullWidth
      maxWidth={false}
      onClose={() => (busy ? undefined : onClose())}
      container={() => document.querySelector('.crm-root')}
      aria-labelledby="crm-dialog-title"
      PaperProps={{ className: 'crm-dialog' }}
    >
      <header className="crm-dialog__head">
        <h2 id="crm-dialog-title">{title}</h2>
        {sub ? <p>{sub}</p> : null}
      </header>
      {children}
    </Dialog>
  </ThemeProvider>
);

export function apiMessage(error: unknown, fallback: string): string {
  const raw = (error as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  if (Array.isArray(raw)) return raw.map(String).join('. ');
  return typeof raw === 'string' && raw ? raw : fallback;
}
