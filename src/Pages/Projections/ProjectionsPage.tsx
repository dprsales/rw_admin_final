import React, { useMemo, useState } from 'react';
import Cookies from 'js-cookie';
import dayjs from 'dayjs';
import { Box, Button, InputAdornment, MenuItem, TextField, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import QueryStatsRoundedIcon from '@mui/icons-material/QueryStatsRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import { useQuery } from '@tanstack/react-query';
import EmptyState from '../../Components/EmptyState';
import { TableSkeleton } from '../../Components/LoadingState';
import PageHeader from '../../Components/PageHeader';
import { getProjections, type Projection, type ProjectionStatus } from '../../api/services';
import { tokens } from '../../Theme/tokens';
import { useCanWrite } from '../../utils/menuWrite';
import { canOpenRoute, menuAccessFromCookie } from '../../utils/roles';
import ProjectionDialog from './ProjectionDialog';
import ProjectionRows from './ProjectionRows';
import { STATUS_LABEL, inr } from './projectionView';

/** Late and soonest first, undated after that, closed deals last. */
const order = (row: Projection) => `${row.status === 'open' ? 0 : row.status === 'won' ? 1 : 2}${row.closureDate || '9999'}`;

/** What the listed rows add up to, in words, so nobody has to guess what a loose number means. */
const Sum: React.FC<{ words: string; rows: Projection[]; color?: string }> = ({ words, rows, color }) => {
  const noFee = rows.filter((row) => row.projectedFee === null).length;
  if (!rows.length) return null;
  return (
    <Typography sx={{ fontSize: 14, color: tokens.textMuted }}>
      {`${words} `}
      <Box component="span" sx={{ fontSize: 18, fontWeight: 700, color: color || tokens.text, fontVariantNumeric: 'tabular-nums' }}>
        {inr(rows.reduce((sum, row) => sum + (row.projectedFee || 0), 0))}
      </Box>
      {noFee ? ` (${noFee} without a fee yet)` : ''}
    </Typography>
  );
};

const ProjectionsPage: React.FC = () => {
  const narrow = useMediaQuery(useTheme().breakpoints.down('md'));
  const canWrite = useCanWrite();
  const canLeads = canOpenRoute(Cookies.get('user_type'), '/leads', menuAccessFromCookie(Cookies.get('menu_access')));
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ProjectionStatus | ''>('');
  const [service, setService] = useState('');
  const [month, setMonth] = useState('');
  const [dialog, setDialog] = useState<{ row: Projection | null } | null>(null);

  const query = useQuery({ queryKey: ['projections', 'all'], queryFn: () => getProjections() });
  const all = useMemo(() => query.data || [], [query.data]);

  const services = useMemo(() => [...new Set(all.map((row) => row.service))].sort(), [all]);
  const months = useMemo(() => [...new Set(all.map((row) => row.closureDate.slice(0, 7)).filter(Boolean))].sort(), [all]);

  const rows = useMemo(() => {
    const words = search.trim().toLowerCase();
    return all
      .filter(
        (row) =>
          (!status || row.status === status) &&
          (!service || row.service === service) &&
          (!month || (month === 'none' ? !row.closureDate : row.closureDate.startsWith(month))) &&
          (!words || [row.client, row.project, row.leadName, row.source, row.remarks].join(' ').toLowerCase().includes(words)),
      )
      .sort((a, b) => order(a).localeCompare(order(b)));
  }, [all, search, status, service, month]);

  const open = rows.filter((row) => row.status === 'open');
  const won = rows.filter((row) => row.status === 'won');
  const filtered = Boolean(search.trim() || status || service || month);
  const clear = () => {
    setSearch('');
    setStatus('');
    setService('');
    setMonth('');
  };
  const add = () => setDialog({ row: null });

  return (
    <Box sx={{ p: { xs: 2, sm: 3 } }}>
      <PageHeader
        title="Projection"
        description="Fees we expect from clients. Private: only people given access can see this page."
        crumbs={[{ label: 'Projection' }]}
        actions={
          canWrite && all.length ? (
            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={add}>Add projection</Button>
          ) : undefined
        }
      />

      {query.isLoading ? (
        <TableSkeleton />
      ) : query.isError ? (
        <EmptyState
          icon={QueryStatsRoundedIcon}
          title="Projections could not be loaded"
          description="Check your connection and try again."
          actionLabel="Try again"
          onAction={() => query.refetch()}
        />
      ) : !all.length ? (
        <EmptyState
          icon={QueryStatsRoundedIcon}
          title="No projections yet"
          description="Add a client you expect to close, with the fee and dates you know so far."
          actionLabel={canWrite ? 'Add projection' : undefined}
          onAction={canWrite ? add : undefined}
        />
      ) : (
        <>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr 1fr', sm: 'minmax(220px, 320px) 150px 200px 190px' },
              gap: 1.25,
              mb: 2.25,
            }}
          >
            <TextField
              size="small"
              placeholder="Search client, project or remarks"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              inputProps={{ 'aria-label': 'Search projections' }}
              InputProps={{ startAdornment: <InputAdornment position="start"><SearchRoundedIcon sx={{ fontSize: 19, color: tokens.textMuted }} /></InputAdornment> }}
              sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' } }}
            />
            <TextField select size="small" value={status} onChange={(event) => setStatus(event.target.value as ProjectionStatus | '')} SelectProps={{ displayEmpty: true, SelectDisplayProps: { 'aria-label': 'Status' } }}>
              <MenuItem value="">All statuses</MenuItem>
              {(Object.keys(STATUS_LABEL) as ProjectionStatus[]).map((value) => (
                <MenuItem key={value} value={value}>{STATUS_LABEL[value]}</MenuItem>
              ))}
            </TextField>
            <TextField select size="small" value={service} onChange={(event) => setService(event.target.value)} SelectProps={{ displayEmpty: true, SelectDisplayProps: { 'aria-label': 'Service' } }}>
              <MenuItem value="">All services</MenuItem>
              {services.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
            </TextField>
            <TextField select size="small" value={month} onChange={(event) => setMonth(event.target.value)} SelectProps={{ displayEmpty: true, SelectDisplayProps: { 'aria-label': 'Closure month' } }} sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' } }}>
              <MenuItem value="">Any closure month</MenuItem>
              {months.map((value) => <MenuItem key={value} value={value}>{`Closing ${dayjs(`${value}-01`).format('MMM YYYY')}`}</MenuItem>)}
              <MenuItem value="none">No closure date</MenuItem>
            </TextField>
          </Box>

          <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 4, rowGap: 0.5, mb: 1.25 }}>
            <Sum words={`Expected from ${open.length} open`} rows={open} />
            <Sum words={`Won from ${won.length}`} rows={won} color={tokens.successText} />
          </Box>

          {rows.length ? (
            <ProjectionRows
              rows={rows}
              canWrite={canWrite}
              linkLeads={canLeads}
              layout={narrow ? 'cards' : 'table'}
              onEdit={(row) => setDialog({ row })}
            />
          ) : (
            <EmptyState title="Nothing matches" description="No projection fits these filters." actionLabel={filtered ? 'Clear filters' : undefined} onAction={clear} />
          )}
        </>
      )}

      <ProjectionDialog open={Boolean(dialog)} row={dialog?.row} canPickLead={canLeads} onClose={() => setDialog(null)} />
    </Box>
  );
};

export default ProjectionsPage;
