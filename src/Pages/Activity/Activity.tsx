import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, InputAdornment, MenuItem, Skeleton, Stack, TextField, Typography } from '@mui/material';
import { SearchRounded } from '@mui/icons-material';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { getActivityLog } from '../../api/services';
import DateField from '../../Components/Inputs/DateField';
import { tokens } from '../../Theme/tokens';
import ActivityList, { PanelBadge } from './ActivityList';
import { AreaToggle } from './ActivityPanel';

const KINDS = [
  { value: '', label: 'Everything' },
  { value: 'added', label: 'Added or came in' },
  { value: 'changed', label: 'Changes' },
  { value: 'note', label: 'Notes' },
  { value: 'call', label: 'Calls' },
  { value: 'whatsapp', label: 'WhatsApp messages' },
  { value: 'file', label: 'Files added' },
  { value: 'deleted', label: 'Anything deleted' },
];

/** Super admin, admin and CEO (the API refuses everyone else). Filters sit in the address. */
const Activity: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const get = (k: string) => params.get(k) || '';
  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    next.delete('p');
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };
  const [typed, setTyped] = useState(get('q'));
  useEffect(() => {
    if (typed.trim() === get('q')) return;
    const timer = window.setTimeout(() => set({ q: typed.trim() }), 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed]);

  const filters = {
    area: get('area') || undefined,
    person: get('person') || undefined,
    panel: get('panel') || undefined,
    kind: get('kind') || undefined,
    from: get('from') || undefined,
    to: get('to') || undefined,
    q: get('q') || undefined,
    page: Number(get('p')) || 1,
  };
  const log = useQuery({
    queryKey: ['activity-log', filters],
    queryFn: () => getActivityLog(filters),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
    retry: 1,
  });
  const filtered = ['area', 'person', 'panel', 'kind', 'from', 'to', 'q'].some((k) => get(k));
  const people = log.data?.people || [];
  const data = log.data;

  return (
    <Box sx={{ p: { xs: 1.5, sm: 2.5 }, maxWidth: 1200, mx: 'auto' }}>
      <Typography component="h1" sx={{ fontSize: { xs: 20, sm: 24 }, fontWeight: 750, color: tokens.text, lineHeight: 1.2 }}>
        Activity
      </Typography>
      <Typography sx={{ fontSize: 13, color: tokens.textMuted, mt: 0.5, mb: 2 }}>
        Who did what in leads, careers and marketing. Nobody can edit or delete these lines.
      </Typography>

      <Box sx={{ mb: 1.5 }}>
        <AreaToggle value={get('area')} onChange={(area) => set({ area })} />
      </Box>
      <Box
        sx={{
          display: 'grid',
          columnGap: 1.25,
          rowGap: 1.75,
          alignItems: 'center',
          gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))', xl: 'minmax(180px, 1.5fr) repeat(5, minmax(0, 1fr)) auto' },
          mb: 2,
        }}
      >
        <TextField
          size="small"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Name or phone"
          inputProps={{ 'aria-label': 'Name or phone' }}
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded fontSize="small" /></InputAdornment> }}
          sx={{ gridColumn: { xs: '1 / -1', md: 'auto' } }}
        />
        <TextField select size="small" label="Person" value={people.some((p) => p._id === get('person')) || ['team', 'system'].includes(get('person')) ? get('person') : ''} onChange={(e) => set({ person: e.target.value })} InputLabelProps={{ shrink: true }} SelectProps={{ displayEmpty: true }}>
          <MenuItem value="">Everyone</MenuItem>
          <MenuItem value="team">Team only</MenuItem>
          <MenuItem value="system">System (forms, ads)</MenuItem>
          {people.map((p) => <MenuItem key={p._id} value={p._id}>{p.name}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="Done in" value={['crm', 'admin'].includes(get('panel')) ? get('panel') : ''} onChange={(e) => set({ panel: e.target.value })} InputLabelProps={{ shrink: true }} SelectProps={{ displayEmpty: true }}>
          <MenuItem value="">Anywhere</MenuItem>
          <MenuItem value="crm">Sales CRM</MenuItem>
          <MenuItem value="admin">Admin</MenuItem>
        </TextField>
        <TextField select size="small" label="Type" value={get('kind')} onChange={(e) => set({ kind: e.target.value })} InputLabelProps={{ shrink: true }} SelectProps={{ displayEmpty: true }}>
          {KINDS.map((k) => <MenuItem key={k.value} value={k.value}>{k.label}</MenuItem>)}
        </TextField>
        <DateField size="small" label="From" value={get('from')} max={get('to') || undefined} disableFuture onChange={(from) => set({ from })} />
        <DateField size="small" label="To" value={get('to')} min={get('from') || undefined} disableFuture onChange={(to) => set({ to })} />
        <Button
          variant="outlined"
          disabled={!filtered}
          onClick={() => {
            setTyped('');
            setParams(new URLSearchParams(), { replace: true });
          }}
          sx={{ textTransform: 'none' }}
        >
          Reset
        </Button>
      </Box>

      <Stack
        direction="row"
        flexWrap="wrap"
        useFlexGap
        columnGap={2.5}
        rowGap={0.75}
        role="note"
        aria-label="What the badges mean"
        sx={{ mb: 1.5, fontSize: 12.5, lineHeight: 1.5, color: tokens.textMuted, '& > div': { display: 'flex', alignItems: 'baseline', gap: 0.75 } }}
      >
        <div><PanelBadge panel="crm" /> Done in the Sales CRM</div>
        <div><PanelBadge panel="admin" /> Done in this admin panel</div>
        <div>No badge: came in by itself, or is an older entry</div>
      </Stack>

      {log.isError ? <Alert severity="error" sx={{ mb: 2 }}>Could not load the activity. Check your connection and try again.</Alert> : null}

      <Box
        component="section"
        aria-label="Activity"
        aria-busy={log.isFetching}
        sx={{ bgcolor: tokens.panel, border: `1px solid ${tokens.border}`, borderRadius: '14px', p: { xs: 1, sm: 2 }, opacity: log.isPlaceholderData ? 0.55 : 1, transition: 'opacity 140ms ease' }}
      >
        {!data ? (
          log.isError ? null : [0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} variant="rounded" height={52} sx={{ bgcolor: tokens.overlay, m: 1 }} />)
        ) : data.rows.length === 0 ? (
          <Typography sx={{ fontSize: 13.5, color: tokens.textMuted, textAlign: 'center', py: 6 }}>
            {filtered ? 'Nothing matches. Try other dates or press Reset.' : 'Nothing recorded yet.'}
          </Typography>
        ) : (
          <>
            <ActivityList rows={data.rows} />
            {data.totalPages > 1 ? (
              <Stack direction="row" justifyContent="center" alignItems="center" gap={2} sx={{ pt: 2 }} role="navigation" aria-label="Activity pages">
                <Button size="small" disabled={data.page <= 1 || log.isFetching} onClick={() => set({ p: String(data.page - 1) })} sx={{ textTransform: 'none' }}>Newer</Button>
                <Typography sx={{ fontSize: 13, color: tokens.textMuted }}>Page {data.page} of {data.totalPages}</Typography>
                <Button size="small" disabled={data.page >= data.totalPages || log.isFetching} onClick={() => set({ p: String(data.page + 1) })} sx={{ textTransform: 'none' }}>Older</Button>
              </Stack>
            ) : null}
          </>
        )}
      </Box>
      {data?.since ? (
        <Typography sx={{ fontSize: 12.5, color: tokens.textMuted, mt: 1.5 }}>
          Full recording began on {new Date(data.since).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })}. Older days show only new leads, applications, notes, calls and stage moves.
        </Typography>
      ) : null}
    </Box>
  );
};

export default Activity;
