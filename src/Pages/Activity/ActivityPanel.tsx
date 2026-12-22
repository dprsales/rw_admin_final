import React, { useState } from 'react';
import { Box, Button, Skeleton, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { ArrowForwardRounded } from '@mui/icons-material';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { getActivityLog } from '../../api/services';
import { tokens } from '../../Theme/tokens';
import ActivityList from './ActivityList';

export const AREAS = [
  { key: '', label: 'All' },
  { key: 'leads', label: 'Leads' },
  { key: 'careers', label: 'Careers' },
  { key: 'marketing', label: 'Marketing' },
];

type Choice = { key: string; label: string };
export const AreaToggle: React.FC<{
  value: string;
  onChange: (v: string) => void;
  options?: Choice[];
}> = ({ value, onChange, options = AREAS }) => (
  <ToggleButtonGroup
    size="small"
    exclusive
    value={value}
    onChange={(_, v) => v !== null && onChange(v)}
    aria-label="What to show"
    sx={{
      '& .MuiToggleButton-root': { textTransform: 'none', fontSize: 12, fontWeight: 600, lineHeight: 1.4, py: 0.5, px: 1.25, borderColor: tokens.border, color: tokens.textMuted },
      '& .Mui-selected': { color: `${tokens.goldHover} !important`, bgcolor: `${tokens.goldSoft} !important` },
    }}
  >
    {options.map((a) => (
      <ToggleButton key={a.key} value={a.key}>{a.label}</ToggleButton>
    ))}
  </ToggleButtonGroup>
);

/** The card opens on what the team did; new leads and applications would crowd it out. */
const VIEWS: Choice[] = [{ key: 'team', label: 'Team' }, ...AREAS];

/** Dashboard card for super admin, admin and CEO: who is doing what right now. */
const ActivityPanel: React.FC = () => {
  const navigate = useNavigate();
  const [view, setView] = useState('team');
  const area = view === 'team' ? '' : view;
  const person = view === 'team' ? 'team' : undefined;
  const log = useQuery({
    queryKey: ['activity-log', { view, limit: 15 }],
    queryFn: () => getActivityLog({ area: area || undefined, person, limit: 15 }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
    retry: 1,
  });
  return (
    <Box
      component="section"
      aria-labelledby="dash-activity"
      sx={{ bgcolor: tokens.panel, border: `1px solid ${tokens.border}`, borderRadius: '14px', boxShadow: tokens.shadowSoft, minWidth: 0, display: 'flex', flexDirection: 'column' }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1, p: 2, pb: 1.25 }}>
        <Box>
          <Typography id="dash-activity" component="h2" sx={{ fontSize: 14.5, fontWeight: 700, color: tokens.text, lineHeight: 1.2 }}>
            Latest activity
          </Typography>
          <Typography sx={{ fontSize: 12, color: tokens.textMuted, mt: 0.4 }}>Who did what, across every team</Typography>
        </Box>
        <Button size="small" endIcon={<ArrowForwardRounded />} onClick={() => navigate(`/activity${person ? '?person=team' : area ? `?area=${area}` : ''}`)} sx={{ textTransform: 'none', whiteSpace: 'nowrap', color: tokens.goldHover }}>
          See all
        </Button>
      </Box>
      <Box sx={{ px: 2, pb: 1.25 }}>
        <AreaToggle value={view} onChange={setView} options={VIEWS} />
      </Box>
      <Box
        tabIndex={0}
        aria-label="Latest activity, newest first"
        aria-busy={log.isFetching}
        sx={{ height: 340, overflowY: 'auto', px: 1, pb: 1, scrollbarWidth: 'thin', scrollbarColor: `${tokens.border} transparent`, opacity: log.isPlaceholderData ? 0.55 : 1, transition: 'opacity 140ms ease' }}
      >
        {log.isError && !log.data ? (
          <Typography role="alert" sx={{ fontSize: 13, color: tokens.textMuted, p: 1 }}>Could not load the activity. Refresh to try again.</Typography>
        ) : !log.data ? (
          [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} variant="rounded" height={48} sx={{ bgcolor: tokens.overlay, m: 1 }} />)
        ) : log.data.rows.length === 0 ? (
          <Typography sx={{ fontSize: 13, color: tokens.textMuted, p: 1 }}>Nothing here yet.</Typography>
        ) : (
          <ActivityList rows={log.data.rows} compact />
        )}
      </Box>
    </Box>
  );
};

export default ActivityPanel;
