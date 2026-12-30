import React, { useState } from 'react';
import { Box, ButtonBase, Link as MuiLink, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  AttachFileRounded,
  CallRounded,
  DeleteOutlineRounded,
  EditNoteRounded,
  NorthEastRounded,
  SyncAltRounded,
  WhatsApp,
} from '@mui/icons-material';
import { whatsappLabel } from '../../crm/whatsappMessages';
import { Link } from 'react-router-dom';
import type { ActivityRow } from '../../api/services';
import { fieldText, OUTCOME, valueText } from '../../crm/changeText';
import { tokens } from '../../Theme/tokens';

const ICON = {
  added: NorthEastRounded,
  changed: SyncAltRounded,
  deleted: DeleteOutlineRounded,
  note: EditNoteRounded,
  note_edited: EditNoteRounded,
  note_deleted: DeleteOutlineRounded,
  call: CallRounded,
  whatsapp: WhatsApp,
  file: AttachFileRounded,
};
const TONE: Partial<Record<ActivityRow['kind'], string>> = {
  added: '#7ba6f5',
  changed: tokens.goldHover,
  call: '#4ccb7f',
  whatsapp: '#25d366',
  deleted: '#ff8a80',
  note_deleted: '#ff8a80',
};
/** Where the person did it. Same words as the two sign-in choices. */
const PANEL = {
  crm: { label: 'Sales CRM', tone: tokens.goldHover },
  admin: { label: 'Admin', tone: '#7ba6f5' },
};
export const PanelBadge: React.FC<{ panel: keyof typeof PANEL }> = ({ panel }) => (
  <Box
    component="span"
    sx={{
      px: 0.85,
      borderRadius: '6px',
      fontSize: 11.5,
      fontWeight: 650,
      lineHeight: '19px',
      whiteSpace: 'nowrap',
      color: PANEL[panel].tone,
      bgcolor: alpha(PANEL[panel].tone, 0.14),
    }}
  >
    {PANEL[panel].label}
  </Box>
);
export const AREA_LABEL = { leads: 'Leads', careers: 'Careers', marketing: 'Marketing' };
const RECORD = {
  lead: 'lead',
  application: 'application from',
  resume: 'resume of',
  hiring_post: 'hiring poster',
  job: 'job opening',
  checklist: 'site-visit checklist for',
};

function recordLink(row: ActivityRow): string | null {
  if (row.kind === 'deleted') return null;
  if (row.recordType === 'lead') return `/leads?lead=${row.recordId}`;
  if (row.recordType === 'application') return `/applications/${row.recordId}`;
  if (row.recordType === 'resume') return `/applications/resume-bank/${row.recordId}`;
  if (row.recordType === 'hiring_post') return '/applications/hiring-posters';
  if (row.recordType === 'checklist') return '/service-briefs';
  return null;
}

const IST = { timeZone: 'Asia/Kolkata' } as const;
const dayKey = (at: string | number) => new Date(at).toLocaleDateString('en-CA', IST);
function dayName(at: string) {
  const key = dayKey(at);
  if (key === dayKey(Date.now())) return 'Today';
  if (key === dayKey(Date.now() - 864e5)) return 'Yesterday';
  return new Date(at).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', ...IST });
}
const clock = (at: string) =>
  new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', ...IST });

const Sentence: React.FC<{ row: ActivityRow }> = ({ row }) => {
  const to = recordLink(row);
  const name = row.title || row.phone || 'no name';
  const it = to ? (
    <MuiLink component={Link} to={to} underline="hover" sx={{ color: tokens.goldHover, fontWeight: 650 }}>
      {name}
    </MuiLink>
  ) : (
    <b>{name}</b>
  );
  const who = <b>{row.personName}</b>;
  const what = RECORD[row.recordType];
  if (row.kind === 'added' && !row.personId) {
    if (row.recordType === 'application') return <>{it} applied{row.text ? <> for <b>{row.text}</b></> : null}</>;
    if (row.recordType === 'lead') return <>{it} came in as a new lead</>;
    return <>New {what} {it}</>;
  }
  switch (row.kind) {
    case 'added':
      return <>{who} added {what} {it}</>;
    case 'deleted':
      return <>{who} deleted {what} {it}</>;
    case 'note':
      return <>{who} wrote a note on {it}</>;
    case 'note_edited':
      return <>{who} edited a note on {it}</>;
    case 'note_deleted':
      return <>{who} deleted a note on {it}</>;
    case 'call':
      return <>{who} called {it}</>;
    case 'whatsapp':
      return <>{who} sent a WhatsApp to {it}</>;
    case 'file':
      return <>{who} added a file to {what} {it}</>;
    default:
      return row.changes.length === 1 ? (
        <>{who} changed {fieldText(row.changes[0].field).toLowerCase()} on {what} {it}</>
      ) : (
        <>{who} updated {what} {it}</>
      );
  }
};

/** Notes and long values: two lines, the rest on click. */
const Quote: React.FC<{ text: string }> = ({ text }) => {
  const [open, setOpen] = useState(false);
  const long = text.length > 130 || text.split('\n').length > 2;
  const body = (
    <Box
      component="span"
      sx={{
        display: open ? 'block' : '-webkit-box',
        WebkitLineClamp: 2,
        WebkitBoxOrient: 'vertical',
        overflow: 'hidden',
        whiteSpace: open ? 'pre-line' : 'normal',
        overflowWrap: 'anywhere',
      }}
    >
      {text}
    </Box>
  );
  const sx = {
    display: 'block',
    width: '100%',
    mt: 0.75,
    px: 1.25,
    py: 0.9,
    borderRadius: '8px',
    bgcolor: tokens.panelAlt,
    color: tokens.text,
    fontSize: 12.5,
    lineHeight: 1.5,
    textAlign: 'left',
    fontFamily: 'inherit',
  } as const;
  if (!long) return <Box sx={sx}>{body}</Box>;
  return (
    <ButtonBase disableRipple aria-expanded={open} onClick={() => setOpen(!open)} sx={{ ...sx, '&:hover': { bgcolor: tokens.overlay } }}>
      {body}
      <Box component="span" sx={{ fontSize: 12, fontWeight: 650, color: tokens.goldHover }}>
        {open ? 'Show less' : 'Read more'}
      </Box>
    </ButtonBase>
  );
};

/** Who did what, newest first, under day headings. `compact` is the dashboard card. */
const ActivityList: React.FC<{ rows: ActivityRow[]; compact?: boolean }> = ({ rows, compact }) => (
  <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none' }}>
    {rows.map((row, i) => {
      const day = dayName(row.at);
      const Icon = ICON[row.kind] || SyncAltRounded;
      const tone = TONE[row.kind] || tokens.textMuted;
      // An id means nothing on screen when the readable name changed with it.
      const changes = row.changes.filter(
        (c) => !['projectId', 'channelPartnerId'].includes(c.field) || row.changes.length === 1,
      );
      const [outcome, ...rest] = row.text.split(': ');
      const quote =
        row.kind === 'call' || row.kind === 'whatsapp'
          ? rest.join(': ')
          : row.recordType === 'application' && row.kind === 'added'
            ? ''
            : row.text;
      return (
        <React.Fragment key={row._id}>
          {!i || dayName(rows[i - 1].at) !== day ? (
            <Typography component="li" sx={{ fontSize: 12, fontWeight: 650, color: tokens.textMuted, pt: i ? 2 : 0, pb: 0.75, px: 1 }}>
              {day}
            </Typography>
          ) : null}
          <Box
            component="li"
            sx={{
              display: 'grid',
              gridTemplateColumns: compact ? '30px minmax(0, 1fr)' : { xs: '30px minmax(0, 1fr)', md: '72px 30px minmax(0, 1fr)' },
              columnGap: 1.5,
              p: 1,
              borderRadius: '10px',
              transition: 'background 140ms ease',
              '&:hover': { bgcolor: tokens.overlay },
            }}
          >
            {compact ? null : (
              <Typography
                component="time"
                dateTime={row.at}
                sx={{ display: { xs: 'none', md: 'block' }, fontSize: 12.5, color: tokens.textMuted, lineHeight: '30px', whiteSpace: 'nowrap' }}
              >
                {clock(row.at)}
              </Typography>
            )}
            <Box
              aria-hidden
              sx={{ width: 30, height: 30, borderRadius: '50%', display: 'grid', placeItems: 'center', color: tone, bgcolor: alpha(tone, 0.14) }}
            >
              <Icon sx={{ fontSize: 16 }} />
            </Box>
            <Box sx={{ minWidth: 0, pt: 0.6 }}>
              <Typography sx={{ fontSize: 13, lineHeight: 1.45, color: tokens.textMuted, overflowWrap: 'anywhere', '& b': { fontWeight: 650, color: tokens.text } }}>
                <Sentence row={row} />
              </Typography>
              <Stack direction="row" flexWrap="wrap" useFlexGap alignItems="center" columnGap={1} rowGap={0.25} sx={{ fontSize: 12, color: tokens.textMuted, mt: 0.25 }}>
                {row.panel ? <PanelBadge panel={row.panel} /> : null}
                <span>{AREA_LABEL[row.area]}</span>
                <Box component="time" dateTime={row.at} sx={{ display: compact ? 'inline' : { md: 'none' } }}>
                  {clock(row.at)}
                </Box>
                {row.kind === 'call' && outcome ? <b>{OUTCOME[outcome] || outcome}</b> : null}
                {row.kind === 'whatsapp' && whatsappLabel(outcome) ? <b>{whatsappLabel(outcome)}</b> : null}
              </Stack>
              {row.kind !== 'deleted' && changes.length ? (
                <Box component="dl" sx={{ m: 0, mt: 0.5, display: 'grid', gridTemplateColumns: 'max-content minmax(0, 1fr)', columnGap: 1.5, rowGap: 0.35, fontSize: 12.5 }}>
                  {(compact ? changes.slice(0, 2) : changes).map((c) => (
                    <React.Fragment key={c.field}>
                      <Box component="dt" sx={{ color: tokens.textMuted }}>{fieldText(c.field)}</Box>
                      <Box
                        component="dd"
                        sx={{
                          m: 0,
                          color: tokens.text,
                          overflowWrap: 'anywhere',
                          ...(compact ? { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } : {}),
                        }}
                      >
                        {c.hidden ? (
                          'Changed'
                        ) : (
                          <>
                            <Box component="span" sx={{ color: tokens.textMuted }}>{valueText(c.field, c.from)}</Box>
                            <Box component="span" aria-label="changed to" sx={{ mx: 0.75, color: tokens.textMuted }}>→</Box>
                            <b>{valueText(c.field, c.to)}</b>
                          </>
                        )}
                      </Box>
                    </React.Fragment>
                  ))}
                </Box>
              ) : null}
              {compact && changes.length > 2 ? (
                <Typography sx={{ fontSize: 12, color: tokens.textMuted, mt: 0.35 }}>and {changes.length - 2} more</Typography>
              ) : null}
              {quote ? <Quote text={quote} /> : null}
            </Box>
          </Box>
        </React.Fragment>
      );
    })}
  </Box>
);

export default ActivityList;
