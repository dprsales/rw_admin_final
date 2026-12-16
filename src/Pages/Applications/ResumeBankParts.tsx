import React, { useRef, useState } from 'react';
import { Avatar, Chip, InputAdornment, TextField } from '@mui/material';
import type { TextFieldProps } from '@mui/material';
import {
  CloudUploadOutlined,
  DescriptionOutlined,
  ImageOutlined,
  InsertDriveFileOutlined,
  PictureAsPdfOutlined,
} from '@mui/icons-material';
import { tokens } from '../../Theme/tokens';
import type { ResumeStatus } from '../../api/services';
import { RESUME_FILE_ACCEPT, RESUME_STATUS_LABELS } from './resumeBankShared';
import './resumeBank.css';

/** Status colours tuned for the dark gold admin. */
export const STATUS_TONE: Record<ResumeStatus, { fg: string; bg: string; border: string }> = {
  new: { fg: '#C9D1DC', bg: 'rgba(164,172,184,0.12)', border: 'rgba(164,172,184,0.35)' },
  called: { fg: '#7DD3E8', bg: 'rgba(34,180,210,0.13)', border: 'rgba(34,180,210,0.38)' },
  shortlisted: { fg: '#8FB8FF', bg: 'rgba(59,130,246,0.14)', border: 'rgba(59,130,246,0.4)' },
  interviewed: { fg: '#F5C46B', bg: 'rgba(245,165,36,0.14)', border: 'rgba(245,165,36,0.4)' },
  hired: { fg: '#6EE7A0', bg: 'rgba(34,197,94,0.14)', border: 'rgba(34,197,94,0.4)' },
  not_a_fit: { fg: '#FF8A80', bg: 'rgba(240,68,56,0.12)', border: 'rgba(240,68,56,0.38)' },
};

export const StatusChip: React.FC<{ status: ResumeStatus; size?: 'small' | 'medium'; onClick?: () => void; selected?: boolean }> = ({
  status,
  size = 'small',
  onClick,
  selected = true,
}) => {
  const tone = STATUS_TONE[status] || STATUS_TONE.new;
  return (
    <Chip
      size={size}
      label={RESUME_STATUS_LABELS[status] || status}
      onClick={onClick}
      sx={{
        fontWeight: 600,
        color: selected ? tone.fg : tokens.textMuted,
        bgcolor: selected ? tone.bg : 'transparent',
        border: `1px solid ${selected ? tone.border : tokens.border}`,
        '&:hover': onClick ? { bgcolor: tone.bg } : undefined,
      }}
    />
  );
};

export function initials(name?: string, fallback?: string) {
  const parts = String(name || fallback || '?').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export const PersonAvatar: React.FC<{ name?: string; email?: string; size?: number }> = ({ name, email, size = 40 }) => (
  <Avatar
    sx={{
      width: size,
      height: size,
      fontSize: size * 0.38,
      fontWeight: 700,
      color: tokens.goldText,
      bgcolor: tokens.goldSoft,
      border: `1px solid rgba(195,155,83,0.35)`,
    }}
  >
    {initials(name, email)}
  </Avatar>
);

/** MUI text field with a leading icon. */
export const IconField: React.FC<TextFieldProps & { icon: React.ReactNode }> = ({ icon, InputProps, ...rest }) => (
  <TextField
    {...rest}
    InputProps={{
      ...InputProps,
      startAdornment: <InputAdornment position="start">{icon}</InputAdornment>,
    }}
  />
);

export const FileTypeIcon: React.FC<{ name: string }> = ({ name }) => {
  const ext = name.toLowerCase().split('.').pop() || '';
  const sx = { color: tokens.goldText };
  if (ext === 'pdf') return <PictureAsPdfOutlined sx={sx} />;
  if (['doc', 'docx', 'rtf', 'txt'].includes(ext)) return <DescriptionOutlined sx={sx} />;
  if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) return <ImageOutlined sx={sx} />;
  return <InsertDriveFileOutlined sx={sx} />;
};

/** Drag and drop, or click to choose. One file. */
export const FileDropZone: React.FC<{
  file?: File | null;
  onFile: (file: File) => void;
  disabled?: boolean;
  compact?: boolean;
  hint?: string;
}> = ({ file, onFile, disabled, compact, hint = 'PDF, Word, text or image, up to 10 MB. Stored privately.' }) => {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      role="button"
      tabIndex={0}
      aria-disabled={disabled}
      onClick={() => !disabled && input.current?.click()}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && !disabled && input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f && !disabled) onFile(f);
      }}
      className={`tw-flex tw-items-center tw-gap-3 tw-rounded-xl tw-border tw-border-dashed tw-transition-colors ${
        compact ? 'tw-px-4 tw-py-3' : 'tw-flex-col tw-justify-center tw-px-6 tw-py-7 tw-text-center'
      } ${disabled ? 'tw-cursor-not-allowed tw-opacity-60' : 'tw-cursor-pointer'}`}
      style={{
        borderColor: over ? tokens.gold : tokens.borderStrong,
        background: over ? tokens.goldSoft : 'rgba(255,255,255,0.02)',
      }}
    >
      <CloudUploadOutlined sx={{ color: tokens.goldText, fontSize: compact ? 24 : 34 }} />
      <div className={compact ? '' : 'tw-mt-1'}>
        <div className="tw-text-sm tw-font-semibold" style={{ color: tokens.text }}>
          {file ? file.name : compact ? 'Drop a file or click to add' : 'Drop the resume here, or click to choose'}
        </div>
        <div className="tw-mt-0.5 tw-text-xs" style={{ color: tokens.textMuted }}>{hint}</div>
      </div>
      <input
        ref={input}
        hidden
        type="file"
        accept={RESUME_FILE_ACCEPT}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = '';
        }}
      />
    </div>
  );
};

export const StatTile: React.FC<{ label: string; value: number | string; active?: boolean; onClick?: () => void; accent?: string }> = ({
  label,
  value,
  active,
  onClick,
  accent,
}) => (
  <button
    type="button"
    onClick={onClick}
    className="tw-flex tw-min-w-[130px] tw-flex-1 tw-flex-col tw-items-start tw-gap-1 tw-rounded-2xl tw-border tw-px-4 tw-py-3 tw-text-left tw-transition-all hover:-tw-translate-y-0.5"
    style={{
      cursor: onClick ? 'pointer' : 'default',
      borderColor: active ? tokens.gold : tokens.border,
      background: active ? tokens.goldSoft : tokens.card,
      boxShadow: tokens.shadowSoft,
      font: 'inherit',
    }}
  >
    <span className="tw-text-[11px] tw-font-semibold tw-uppercase tw-tracking-wider" style={{ color: tokens.textMuted }}>
      {label}
    </span>
    <span className="tw-text-2xl tw-font-bold" style={{ color: accent || tokens.text }}>{value}</span>
  </button>
);
