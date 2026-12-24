import type { ResumeFileLabel, ResumeSource, ResumeStatus } from '../../api/services';

export const RESUME_STATUS_LABELS: Record<ResumeStatus, string> = {
  new: 'New',
  called: 'Called',
  shortlisted: 'Shortlisted',
  interviewed: 'Interviewed',
  hired: 'Hired',
  not_a_fit: 'Not a fit',
};

export const RESUME_STATUS_COLORS: Record<ResumeStatus, 'default' | 'info' | 'warning' | 'success' | 'error'> = {
  new: 'default',
  called: 'info',
  shortlisted: 'info',
  interviewed: 'warning',
  hired: 'success',
  not_a_fit: 'error',
};

export const RESUME_SOURCE_LABELS: Record<ResumeSource, string> = {
  drive: 'Drive import',
  gmail: 'Gmail',
  website: 'Website',
  naukri: 'Naukri',
  manual: 'Added by hand',
};

export const FILE_LABEL_NAMES: Record<ResumeFileLabel, string> = {
  resume: 'Resume',
  other: 'Other document',
  check: 'Check',
  sensitive: 'Sensitive',
};

export const RESUME_FILE_ACCEPT = '.pdf,.doc,.docx,.rtf,.txt,.png,.jpg,.jpeg,.webp';

export function formatShortDate(value?: string) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatSize(bytes?: number) {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Friendly text for API errors, including the 403 a seat without Resume bank access gets. */
export function resumeBankError(error: any, fallback: string) {
  const status = error?.response?.status;
  if (status === 403) return 'The Resume bank is open to HR and CEO seats. Ask a super admin if you need it.';
  const message = error?.response?.data?.message;
  return typeof message === 'string' && message ? message : fallback;
}
