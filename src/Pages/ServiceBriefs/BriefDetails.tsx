import React from 'react';
import { Box, Chip, Link, Typography } from '@mui/material';
import { tokens } from '../../Theme/tokens';
import type { PrintDoc, PrintSection } from './printBrief';

/** Plain headings for the screen; the printed copy keeps its own. */
const TITLE: Record<string, string> = {
  Details: 'Contact',
  Need: 'What they need',
  Challenge: 'Challenge and notes',
};

const trimmed = (value?: string | null) => String(value ?? '').trim();
const listOf = (items?: string[]) => (items || []).map((item) => trimmed(item)).filter(Boolean);

function hrefFor(label: string, value: string): string | undefined {
  if (label === 'Email') return `mailto:${value}`;
  if (label === 'Phone') return `tel:${value.replace(/[^\d+]/g, '')}`;
  return /^https?:\/\/\S+$/i.test(value) ? value : undefined;
}

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <Box
    sx={{
      display: 'grid',
      gridTemplateColumns: { xs: '1fr', sm: '150px minmax(0, 1fr)' },
      columnGap: 2,
      rowGap: 0.5,
      py: 1.25,
      borderTop: `1px solid ${tokens.border}`,
      '&:first-of-type': { borderTop: 0 },
    }}
  >
    <Typography component="dt" variant="body2" sx={{ color: tokens.textMuted }}>
      {label}
    </Typography>
    <Box component="dd" sx={{ m: 0, minWidth: 0 }}>
      {children}
    </Box>
  </Box>
);

const Text: React.FC<{ label: string; value: string }> = ({ label, value }) => {
  const href = hrefFor(label, value);
  return (
    <Typography variant="body2" sx={{ color: tokens.text, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
      {href ? (
        <Link href={href} underline="hover" {...(href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          {value}
        </Link>
      ) : (
        value
      )}
    </Typography>
  );
};

const Chips: React.FC<{ items: string[]; color?: string; bg?: string }> = ({ items, color = tokens.text, bg = tokens.overlay }) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
    {items.map((item, index) => (
      <Chip
        key={`${item}-${index}`}
        size="small"
        label={item}
        sx={{
          height: 'auto',
          minHeight: 26,
          maxWidth: '100%',
          bgcolor: bg,
          color,
          '& .MuiChip-label': { whiteSpace: 'normal', overflowWrap: 'anywhere', py: 0.4 },
        }}
      />
    ))}
  </Box>
);

/** Answers of one section as rows, plus the questions left blank. */
function sectionRows(section: PrintSection): { rows: React.ReactNode[]; blank: string[] } {
  const rows: React.ReactNode[] = [];
  const blank: string[] = [];
  const addText = (label: string, raw?: string | null) => {
    const value = trimmed(raw);
    if (!value) {
      blank.push(label);
      return;
    }
    rows.push(<Row key={label} label={label}><Text label={label} value={value} /></Row>);
  };

  (section.fields || []).forEach((field) => addText(field.label, field.value));
  (section.chips || []).forEach(({ label, items }) => {
    const list = listOf(items);
    if (list.length < 2) addText(label, list[0]);
    else rows.push(<Row key={label} label={label}><Chips items={list} /></Row>);
  });
  (section.texts || []).forEach((field) => addText(field.label, field.value));

  if (section.assets) {
    const { items = [], skipped, skipReason } = section.assets;
    const withStatus = (status: string) => items.filter((item) => item.status === status).map((item) => item.label);
    if (skipped) {
      addText('Skipped', trimmed(skipReason) || 'No reason given');
    } else {
      const have = withStatus('have');
      const need = withStatus('need');
      if (have.length) {
        rows.push(<Row key="have" label="They have"><Chips items={have} color={tokens.successText} bg={tokens.successSoft} /></Row>);
      }
      if (need.length) {
        rows.push(<Row key="need" label="They need"><Chips items={need} color={tokens.warningText} bg={tokens.warningSoft} /></Row>);
      }
      blank.push(...items.filter((item) => item.status !== 'have' && item.status !== 'need').map((item) => item.label));
      if (!items.length) blank.push('Assets');
    }
  }
  return { rows, blank };
}

/** Everything the person filled on the Brand, Social or Happening Hyderabad form. */
const BriefDetails: React.FC<{ doc: PrintDoc }> = ({ doc }) => (
  <>
    {doc.sections.map((section) => {
      const { rows, blank } = sectionRows(section);
      if (!rows.length && section.title === 'Source') return null;
      return (
        <Box component="section" key={section.title} sx={{ mb: 3 }}>
          <Typography component="h3" sx={{ m: 0, mb: 1, fontSize: 15, fontWeight: 700, color: tokens.text }}>
            {TITLE[section.title] || section.title}
          </Typography>
          <Box sx={{ border: `1px solid ${tokens.border}`, borderRadius: 2, px: 2, bgcolor: tokens.panelAlt }}>
            {rows.length ? <Box component="dl" sx={{ m: 0 }}>{rows}</Box> : null}
            {blank.length && section.title !== 'Source' ? (
              <Typography
                variant="caption"
                sx={{ display: 'block', py: 1.25, color: tokens.textMuted, borderTop: rows.length ? `1px solid ${tokens.border}` : 0 }}
              >
                Left blank: {blank.join(', ')}
              </Typography>
            ) : null}
          </Box>
        </Box>
      );
    })}
  </>
);

export default BriefDetails;
