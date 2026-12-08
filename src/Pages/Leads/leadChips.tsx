import React from 'react';
import { Box, Chip, Typography } from '@mui/material';
import LocalFireDepartmentOutlinedIcon from '@mui/icons-material/LocalFireDepartmentOutlined';
import WbSunnyOutlinedIcon from '@mui/icons-material/WbSunnyOutlined';
import AcUnitOutlinedIcon from '@mui/icons-material/AcUnitOutlined';
import { tokens } from '../../Theme/tokens';
import {
  CRM_SOURCE_LABEL,
  STAGE_LABEL,
  TELECALLER_STAGE_LABEL,
  TEMPERATURE_LABEL,
  leadSourceLabel,
  type Lead,
} from './Leads';

/**
 * One colour language for lead labels, so status / heat / source read at a glance.
 * Colours are display-only (not buttons). Same set on admin Leads and the Sales Mandate tab.
 */
export type ChipTone = { bg: string; fg: string; dot: string };

const violet: ChipTone = { bg: 'rgba(167,139,250,0.16)', fg: '#C4B5FD', dot: '#A78BFA' };
const teal: ChipTone = { bg: 'rgba(45,190,180,0.16)', fg: '#7FDCD4', dot: '#2DBEB4' };
const blue: ChipTone = { bg: tokens.infoSoft, fg: tokens.infoText, dot: tokens.info };
const amber: ChipTone = { bg: tokens.warningSoft, fg: tokens.warningText, dot: tokens.warning };
const green: ChipTone = { bg: tokens.successSoft, fg: tokens.successText, dot: '#4CB07F' };
const red: ChipTone = { bg: tokens.dangerSoft, fg: tokens.dangerText, dot: tokens.danger };
const gold: ChipTone = { bg: tokens.goldSoft, fg: tokens.goldText, dot: tokens.gold };
const grey: ChipTone = { bg: tokens.overlayStrong, fg: tokens.textMuted, dot: tokens.textMuted };
const indigo: ChipTone = { bg: 'rgba(99,125,255,0.18)', fg: '#A9B8FF', dot: '#637DFF' };

/** Funnel colour: blue new, amber chasing, violet talking, teal visits, gold closing, green won, red lost. */
export const STAGE_TONE: Record<string, ChipTone> = {
  new_lead: blue,
  attempted_contact: amber,
  connected: violet,
  qualified: violet,
  site_visit_planned: teal,
  site_visit_done: teal,
  negotiation: violet,
  booking_token: gold,
  won_booked: green,
  lost: red,
  nurture: grey,
};

export const TEMPERATURE_TONE: Record<string, ChipTone> = {
  hot: red,
  warm: amber,
  cold: blue,
};

export const CRM_SOURCE_TONE: Record<string, ChipTone> = {
  meta: indigo,
  google: amber,
  whatsapp: green,
  website: gold,
  referral: violet,
  channel_partner: teal,
  walk_in: teal,
  housing: violet,
  manual: grey,
  other: grey,
};

const TEMPERATURE_ICON: Record<string, React.ElementType> = {
  hot: LocalFireDepartmentOutlinedIcon,
  warm: WbSunnyOutlinedIcon,
  cold: AcUnitOutlinedIcon,
};

const chipBaseSx = {
  height: 22,
  fontSize: 11,
  fontWeight: 600,
  borderRadius: '6px',
  border: '1px solid transparent',
  '& .MuiChip-label': { px: 0.9 },
  '& .MuiChip-icon': { ml: 0.6, mr: -0.25 },
} as const;

function Dot({ color }: { color: string }) {
  return (
    <Box
      component="span"
      sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: color, flexShrink: 0, ml: '8px !important' }}
    />
  );
}

/** Plain tone chip, used by the filter drawer and active-filter row too. */
export function ToneChip({
  label,
  tone,
  icon,
  dot = true,
  title,
}: {
  label: string;
  tone: ChipTone;
  icon?: React.ElementType;
  dot?: boolean;
  title?: string;
}) {
  const Icon = icon;
  return (
    <Chip
      size="small"
      title={title}
      label={label}
      icon={
        Icon ? (
          <Icon sx={{ fontSize: '14px !important', color: `${tone.dot} !important` }} />
        ) : dot ? (
          <Dot color={tone.dot} />
        ) : undefined
      }
      sx={{ ...chipBaseSx, bgcolor: tone.bg, color: tone.fg, borderColor: `${tone.dot}33` }}
    />
  );
}

/** Status: telecaller word on the chip, CRM stage in small text under it. */
export function StageChip({ stage, showCrmLabel = true }: { stage?: string; showCrmLabel?: boolean }) {
  if (!stage) return <Typography variant="caption" sx={{ color: tokens.textMuted }}>-</Typography>;
  const tone = STAGE_TONE[stage] || grey;
  const desk = TELECALLER_STAGE_LABEL[stage] || STAGE_LABEL[stage] || stage;
  const crm = STAGE_LABEL[stage] || stage;
  return (
    <Box sx={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0.25 }}>
      <ToneChip label={desk} tone={tone} title={crm} />
      {showCrmLabel && crm !== desk ? (
        <Typography variant="caption" sx={{ color: tokens.textMuted, fontSize: 10.5, pl: 0.25 }}>
          {crm}
        </Typography>
      ) : null}
    </Box>
  );
}

export function HeatChip({ temperature }: { temperature?: string }) {
  if (!temperature) return <Typography variant="caption" sx={{ color: tokens.textMuted }}>-</Typography>;
  return (
    <ToneChip
      label={TEMPERATURE_LABEL[temperature] || temperature}
      tone={TEMPERATURE_TONE[temperature] || grey}
      icon={TEMPERATURE_ICON[temperature]}
    />
  );
}

/** CRM source when set (Meta Ads, Google Ads...), else the website form it came from. */
export function SourceChip({ lead }: { lead: Pick<Lead, 'crmSource' | 'source' | 'pageSource'> }) {
  if (lead.crmSource) {
    return (
      <ToneChip
        label={CRM_SOURCE_LABEL[lead.crmSource] || lead.crmSource}
        tone={CRM_SOURCE_TONE[lead.crmSource] || grey}
      />
    );
  }
  const label = leadSourceLabel(lead as Lead);
  if (!label || label === '-') {
    return <Typography variant="caption" sx={{ color: tokens.textMuted }}>-</Typography>;
  }
  return <ToneChip label={label} tone={gold} />;
}
