import { useState } from 'react';
import { Box, ButtonBase, Paper, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { getLeadStatusShare, type GetLeadsParams, type ShareCounts } from '../../api/services';
import { tokens } from '../../Theme/tokens';
import { STAGE_LABEL, STAGE_OPTIONS, TEMPERATURE_OPTIONS } from './Leads';
import { STAGE_TONE, TEMPERATURE_TONE, type ChipTone } from './leadChips';

/** 63%, 2.3%, 0%. One decimal only where a whole number would hide the change. */
export function shareText(n: number, total: number): string {
  if (!n || !total) return '0%';
  const p = (n / total) * 100;
  if (p < 0.1) return 'under 0.1%';
  if (p < 10 || (n < total && p > 99)) return `${Number((Math.floor(p * 10) / 10).toFixed(1))}%`;
  return `${Math.round(p)}%`;
}

type Option = { value: string; label: string; always?: boolean };

// Leads.tsx imports this file and this file imports Leads.tsx labels, so read them when drawing, not on load.
const stageOptions = (): Option[] => [
  // Closures stay in view at zero: that is the number everyone is waiting for.
  ...STAGE_OPTIONS.map((o) => ({ value: o.value as string, label: o.label as string, always: o.value === 'won_booked' })),
  { value: 'proposal_sent', label: STAGE_LABEL.proposal_sent },
];

type Props = {
  params: GetLeadsParams;
  stages: string[];
  temperatures: string[];
  onStages: (next: string[]) => void;
  onTemperatures: (next: string[]) => void;
};

/** All leads in the list as 100%, split by stage or by status (hot, warm, cold, dead). Tap one to show only those leads. */
export default function StatusShare({ params, stages, temperatures, onStages, onTemperatures }: Props) {
  const [view, setView] = useState<'stage' | 'heat'>('stage');
  // Under the 'leads' key, so saving anything on a lead refreshes it with the table.
  const { data } = useQuery({
    queryKey: ['leads', 'share', params],
    queryFn: () => getLeadStatusShare(params),
    placeholderData: (prev) => prev,
    refetchInterval: 60_000,
    retry: 1,
  });
  if (!data?.stages?.total) return null;

  const heat = view === 'heat';
  const share: ShareCounts = heat ? data.temperatures : data.stages;
  const tones: Record<string, ChipTone> = heat ? TEMPERATURE_TONE : STAGE_TONE;
  const picked = heat ? temperatures : stages;
  const onPick = heat ? onTemperatures : onStages;
  const rows = (heat ? (TEMPERATURE_OPTIONS as unknown as Option[]) : stageOptions())
    .map((o) => ({ ...o, n: share.counts[o.value] || 0, dot: tones[o.value]?.dot || tokens.textMuted }))
    .filter((o) => o.n || o.always || picked.includes(o.value));

  return (
    <Paper
      component="section"
      aria-label="Leads by stage and status"
      elevation={0}
      sx={{ mb: 2, px: 2, pt: 1.5, pb: 1, borderRadius: '10px', border: `1px solid ${tokens.border}` }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1.25 }}>
        <Typography variant="body2" sx={{ color: tokens.textMuted }}>
          <Box component="span" sx={{ color: tokens.text, fontWeight: 700 }}>
            {share.total.toLocaleString('en-IN')} leads
          </Box>{' '}
          are 100%
        </Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={view}
          aria-label="Split by"
          onChange={(_, next) => next && setView(next)}
          sx={{
            '& .MuiToggleButton-root': { px: 1.5, py: 0.25, minHeight: 30, fontSize: 12.5, fontWeight: 600, textTransform: 'none', color: tokens.textMuted, borderColor: tokens.border },
            '& .MuiToggleButton-root.Mui-selected, & .MuiToggleButton-root.Mui-selected:hover': { color: tokens.goldText, bgcolor: tokens.goldSoft },
          }}
        >
          <ToggleButton value="stage">Stage</ToggleButton>
          <ToggleButton value="heat">Status</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      <Box aria-hidden="true" sx={{ display: 'flex', gap: '2px', height: 10, borderRadius: '5px', overflow: 'hidden' }}>
        {rows.filter((r) => r.n).map((r) => (
          <Box key={r.value} sx={{ flexGrow: r.n, flexBasis: 0, minWidth: '4px', bgcolor: r.dot }} />
        ))}
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(auto-fill, minmax(150px, 1fr))' },
          mt: 0.75,
          mx: -1,
        }}
      >
        {rows.map((r) => {
          const on = picked.includes(r.value);
          return (
            <ButtonBase
              key={r.value}
              disabled={!r.n && !on}
              aria-pressed={on}
              title={on ? 'Show all again' : `Show only ${r.label}`}
              onClick={() => onPick(picked.length === 1 && on ? [] : [r.value])}
              sx={{
                display: 'block',
                textAlign: 'left',
                px: 1,
                py: 0.75,
                borderRadius: '8px',
                bgcolor: on ? tokens.goldSoft : 'transparent',
                '&:hover': { bgcolor: on ? tokens.goldSoft : tokens.overlayStrong },
                '&.Mui-focusVisible': { outline: `2px solid ${tokens.gold}` },
              }}
            >
              <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.75, fontSize: 12, color: tokens.textMuted }}>
                <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: r.dot, flexShrink: 0 }} />
                <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.label}</Box>
              </Box>
              <Box component="span" sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, pl: 1.75, fontVariantNumeric: 'tabular-nums' }}>
                <Box component="span" sx={{ fontSize: 18, fontWeight: 700, lineHeight: 1.4, color: tokens.text }}>
                  {shareText(r.n, share.total)}
                </Box>
                <Box component="span" sx={{ fontSize: 12, color: tokens.textMuted }}>{r.n.toLocaleString('en-IN')}</Box>
              </Box>
            </ButtonBase>
          );
        })}
      </Box>
    </Paper>
  );
}
