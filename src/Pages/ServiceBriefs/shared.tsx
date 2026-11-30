import React from 'react';
import { Box, Chip, Typography } from '@mui/material';
import { tokens } from '../../Theme/tokens';

export const rowsPerPage = 12;

export const formatDate = (value?: string) =>
  value
    ? new Date(value).toLocaleDateString(undefined, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '-';

export const errorMessage = (error: any): string =>
  error?.response?.data?.message ?? 'Something went wrong. Please try again.';

export const joinList = (items?: string[]) =>
  (items || []).filter(Boolean).join(', ') || '-';

/** Split stored "; " challenge / notes strings back into pick chips. */
export const splitPicks = (value?: string) =>
  String(value || '')
    .split(';')
    .map((item) => item.trim())
    .filter(Boolean);

/** Split textarea / comma input into trimmed strings. */
export const splitLines = (value: string) =>
  value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);

export const Detail: React.FC<{ label: string; value?: string; link?: string }> = ({
  label,
  value,
  link,
}) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography
      variant="caption"
      sx={{ display: 'block', mb: 0.4, color: tokens.textMuted, letterSpacing: '0.04em', textTransform: 'uppercase', fontSize: 11 }}
    >
      {label}
    </Typography>
    {link && value ? (
      <Typography
        component="a"
        href={link}
        target={link.startsWith('http') ? '_blank' : undefined}
        rel="noreferrer"
        variant="body2"
        sx={{ color: tokens.goldText, overflowWrap: 'anywhere' }}
      >
        {value}
      </Typography>
    ) : (
      <Typography variant="body2" sx={{ color: tokens.text, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
        {value || '-'}
      </Typography>
    )}
  </Box>
);

/** Form-step block: Details / Need / Assets / Challenge. */
export const StepSection: React.FC<{
  step: string;
  title: string;
  hint?: string;
  children: React.ReactNode;
}> = ({ step, title, hint, children }) => (
  <Box
    component="section"
    aria-label={`${title} step`}
    sx={{
      mb: 2.5,
      p: 2,
      borderRadius: 2,
      border: `1px solid ${tokens.border}`,
      bgcolor: tokens.panelAlt,
    }}
  >
    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: hint ? 0.5 : 1.5, flexWrap: 'wrap' }}>
      <Typography
        component="span"
        sx={{
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          color: tokens.gold,
        }}
      >
        {step}
      </Typography>
      <Typography component="h3" sx={{ m: 0, fontSize: 16, fontWeight: 700, color: tokens.text }}>
        {title}
      </Typography>
    </Box>
    {hint ? (
      <Typography variant="caption" sx={{ display: 'block', mb: 1.5, color: tokens.textMuted }}>
        {hint}
      </Typography>
    ) : null}
    {children}
  </Box>
);

/** Selected form answers as wrap chips (what the visitor tapped). */
export const ChoiceChips: React.FC<{
  label?: string;
  items?: string[];
  emptyText?: string;
  tone?: 'default' | 'selected' | 'muted';
}> = ({ label, items, emptyText = 'Nothing selected', tone = 'selected' }) => {
  const list = (items || []).map((item) => String(item || '').trim()).filter(Boolean);
  return (
    <Box sx={{ mb: label ? 1.75 : 0, minWidth: 0 }}>
      {label ? (
        <Typography
          variant="caption"
          sx={{
            display: 'block',
            mb: 0.75,
            color: tokens.textMuted,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            fontSize: 11,
          }}
        >
          {label}
        </Typography>
      ) : null}
      {list.length === 0 ? (
        <Typography variant="body2" sx={{ color: tokens.textMuted }}>
          {emptyText}
        </Typography>
      ) : (
        <Box
          role="list"
          aria-label={label || 'Selected answers'}
          sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}
        >
          {list.map((item) => (
            <Chip
              key={item}
              role="listitem"
              size="small"
              label={item}
              sx={{
                maxWidth: '100%',
                height: 'auto',
                py: 0.5,
                fontWeight: 600,
                whiteSpace: 'normal',
                bgcolor:
                  tone === 'selected'
                    ? tokens.goldSoft
                    : tone === 'muted'
                      ? tokens.overlay
                      : tokens.input,
                color: tone === 'selected' ? tokens.goldText : tokens.text,
                border: `1px solid ${tone === 'selected' ? tokens.gold : tokens.border}`,
                '& .MuiChip-label': {
                  whiteSpace: 'normal',
                  overflowWrap: 'anywhere',
                  display: 'block',
                  lineHeight: 1.35,
                  px: 1,
                },
              }}
            />
          ))}
        </Box>
      )}
    </Box>
  );
};

type AssetRow = { key: string; label: string; status: string };

const statusMeta = (status: string) => {
  if (status === 'have') {
    return { label: 'Have', bgcolor: tokens.successSoft, color: tokens.successText, border: tokens.success };
  }
  if (status === 'need') {
    return { label: 'Need', bgcolor: tokens.warningSoft, color: tokens.warningText, border: tokens.warning };
  }
  return { label: 'Not set', bgcolor: tokens.overlay, color: tokens.textMuted, border: tokens.border };
};

/** Live-form Have / Need matrix readback. */
export const AssetMatrix: React.FC<{
  items?: AssetRow[];
  skipped?: boolean;
  skipReason?: string;
  title?: string;
}> = ({ items, skipped, skipReason, title = 'Assets' }) => {
  if (skipped) {
    return (
      <Box>
        <ChoiceChips label="Mode" items={['Skipped']} />
        <Detail label="Why they skipped" value={skipReason || 'No reason given'} />
      </Box>
    );
  }

  const rows = items || [];
  if (!rows.length) {
    return <Typography variant="body2" sx={{ color: tokens.textMuted }}>No assets listed</Typography>;
  }

  const haveCount = rows.filter((row) => row.status === 'have').length;
  const needCount = rows.filter((row) => row.status === 'need').length;

  return (
    <Box>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1.25 }}>
        <Chip
          size="small"
          label={`${haveCount} Have`}
          sx={{ fontWeight: 700, bgcolor: tokens.successSoft, color: tokens.successText }}
        />
        <Chip
          size="small"
          label={`${needCount} Need`}
          sx={{ fontWeight: 700, bgcolor: tokens.warningSoft, color: tokens.warningText }}
        />
        <Chip
          size="small"
          label={`${rows.length} total`}
          sx={{ fontWeight: 600, bgcolor: tokens.overlay, color: tokens.textMuted }}
        />
      </Box>

      <Box
        role="table"
        aria-label={title}
        sx={{
          border: `1px solid ${tokens.border}`,
          borderRadius: 1.5,
          overflow: 'hidden',
          bgcolor: tokens.panel,
        }}
      >
        <Box
          role="row"
          sx={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) 72px 72px',
            gap: 1,
            px: 1.5,
            py: 1,
            bgcolor: tokens.surfaceAlt,
            borderBottom: `1px solid ${tokens.border}`,
          }}
        >
          <Typography role="columnheader" variant="caption" sx={{ fontWeight: 700, color: tokens.textMuted }}>
            Asset
          </Typography>
          <Typography role="columnheader" variant="caption" sx={{ fontWeight: 700, color: tokens.textMuted, textAlign: 'center' }}>
            Have
          </Typography>
          <Typography role="columnheader" variant="caption" sx={{ fontWeight: 700, color: tokens.textMuted, textAlign: 'center' }}>
            Need
          </Typography>
        </Box>

        {rows.map((row) => {
          const haveOn = row.status === 'have';
          const needOn = row.status === 'need';
          return (
            <Box
              key={`${row.key}-${row.label}`}
              role="row"
              sx={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr) 72px 72px',
                gap: 1,
                alignItems: 'center',
                px: 1.5,
                py: 1,
                borderBottom: `1px solid ${tokens.border}`,
                '&:last-of-type': { borderBottom: 0 },
              }}
            >
              <Typography role="cell" variant="body2" sx={{ color: tokens.text, overflowWrap: 'anywhere', minWidth: 0 }}>
                {row.label}
              </Typography>
              <Box role="cell" sx={{ display: 'flex', justifyContent: 'center' }}>
                <StatusMark active={haveOn} kind="have" />
              </Box>
              <Box role="cell" sx={{ display: 'flex', justifyContent: 'center' }}>
                <StatusMark active={needOn} kind="need" />
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
};

const StatusMark: React.FC<{ active: boolean; kind: 'have' | 'need' }> = ({ active, kind }) => {
  const meta = statusMeta(kind);
  return (
    <Box
      aria-label={active ? meta.label : `Not ${meta.label.toLowerCase()}`}
      sx={{
        width: 28,
        height: 28,
        borderRadius: 1,
        display: 'grid',
        placeItems: 'center',
        fontSize: 12,
        fontWeight: 800,
        bgcolor: active ? meta.bgcolor : tokens.overlay,
        color: active ? meta.color : tokens.textMuted,
        border: `1px solid ${active ? meta.border : tokens.border}`,
        opacity: active ? 1 : 0.55,
      }}
    >
      {active ? (kind === 'have' ? 'H' : 'N') : '·'}
    </Box>
  );
};

/** Compact contact grid used in Details step. */
export const FieldGrid: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Box
    sx={{
      display: 'grid',
      gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
      gap: 2,
      minWidth: 0,
    }}
  >
    {children}
  </Box>
);

/** Keep older chip helper for edit screens that still need a quick strip. */
export const AssetChips: React.FC<{ items?: AssetRow[] }> = ({ items }) => {
  if (!items?.length) {
    return <Typography variant="body2" sx={{ color: tokens.textMuted }}>None listed</Typography>;
  }
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
      {items.map((item) => {
        const meta = statusMeta(item.status);
        return (
          <Chip
            key={`${item.key}-${item.label}`}
            size="small"
            label={`${item.label}: ${meta.label}`}
            sx={{
              fontWeight: 600,
              bgcolor: meta.bgcolor,
              color: meta.color,
              border: `1px solid ${meta.border}`,
              maxWidth: '100%',
              height: 'auto',
              '& .MuiChip-label': { whiteSpace: 'normal', overflowWrap: 'anywhere' },
            }}
          />
        );
      })}
    </Box>
  );
};
