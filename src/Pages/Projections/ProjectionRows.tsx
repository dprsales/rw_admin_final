import React, { useState } from 'react';
import {
  Box,
  Chip,
  IconButton,
  Link as MuiLink,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import { Link as RouterLink } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import ConfirmDialog from '../../Components/ConfirmDialog';
import { deleteProjection, updateProjection, type Projection } from '../../api/services';
import { tokens } from '../../Theme/tokens';
import { STATUS_LABEL, closureMark, followUpMark, inr, isLate, showDay, type DateMark } from './projectionView';

const TONE = { late: tokens.dangerText, soon: tokens.warningText };

const Day: React.FC<{ day: string; mark?: DateMark }> = ({ day, mark }) =>
  day ? (
    <Box sx={{ whiteSpace: 'nowrap' }}>
      {showDay(day)}
      {mark ? (
        <Box component="span" sx={{ display: 'block', fontSize: 12, fontWeight: 700, color: TONE[mark.tone] }}>{mark.text}</Box>
      ) : null}
    </Box>
  ) : (
    <>-</>
  );

/** Same meaning as everywhere in the admin: blue is running, green is won, red is lost. */
const STATUS_TONE: Record<Projection['status'], { bgcolor: string; color: string }> = {
  open: { bgcolor: tokens.infoSoft, color: tokens.infoText },
  won: { bgcolor: tokens.successSoft, color: tokens.successText },
  lost: { bgcolor: tokens.dangerSoft, color: tokens.dangerText },
};

type OpenStatus = (anchor: HTMLElement) => void;

/** Shows the status. With `onOpen` it is also the button that changes it. */
const StatusChip: React.FC<{ row: Projection; onOpen?: OpenStatus }> = ({ row, onOpen }) => (
  <Chip
    size="small"
    label={STATUS_LABEL[row.status]}
    sx={{
      height: 24,
      minWidth: 54,
      fontSize: 12,
      fontWeight: 700,
      ...STATUS_TONE[row.status],
      '&&:hover, &&:focus-visible': { bgcolor: STATUS_TONE[row.status].bgcolor, boxShadow: onOpen ? `0 0 0 1px ${STATUS_TONE[row.status].color}` : 'none' },
      '& .MuiChip-icon': { order: 1, ml: -0.75, mr: 0.5, color: 'inherit', fontSize: 18 },
    }}
    {...(onOpen
      ? {
          icon: <KeyboardArrowDownRoundedIcon />,
          onClick: (event: React.MouseEvent<HTMLElement>) => onOpen(event.currentTarget),
          'aria-haspopup': 'menu' as const,
          'aria-label': `${STATUS_LABEL[row.status]}. Change status of ${row.client}`,
        }
      : null)}
  />
);

const Actions: React.FC<{ row: Projection; onEdit: () => void; onDelete: () => void }> = ({ row, onEdit, onDelete }) => (
  <Box sx={{ display: 'inline-flex', ml: -0.75 }}>
    <Tooltip title="Edit">
      <IconButton size="small" aria-label={`Edit ${row.client}`} onClick={onEdit}>
        <EditRoundedIcon sx={{ fontSize: 18 }} />
      </IconButton>
    </Tooltip>
    <Tooltip title="Delete">
      <IconButton size="small" aria-label={`Delete ${row.client}`} onClick={onDelete} sx={{ '&:hover': { color: tokens.dangerText } }}>
        <DeleteOutlineRoundedIcon sx={{ fontSize: 18 }} />
      </IconButton>
    </Tooltip>
  </Box>
);

/** A thin line on the left says the row needs someone: red when a date has passed, amber when it is today. */
const edge = (row: Projection) => {
  const today = [followUpMark(row), closureMark(row)].some((mark) => mark?.text === 'Today');
  const color = isLate(row) ? tokens.danger : today ? tokens.warning : '';
  return color ? `inset 3px 0 0 ${color}` : 'none';
};

type Props = {
  rows: Projection[];
  canWrite: boolean;
  onEdit: (row: Projection) => void;
  /** `cards` for narrow places: phones and the lead side panel. */
  layout: 'table' | 'cards';
  /** Show the linked lead as a link to its side panel. */
  linkLeads?: boolean;
};

/** The same projections on the Projection page and inside a lead. */
const ProjectionRows: React.FC<Props> = ({ rows, canWrite, onEdit, layout, linkLeads = false }) => {
  const queryClient = useQueryClient();
  const [removing, setRemoving] = useState<Projection | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) => deleteProjection(id),
    onSuccess: () => {
      toast.success('Projection deleted');
      setRemoving(null);
      queryClient.invalidateQueries({ queryKey: ['projections'] });
    },
    onError: () => toast.error('Not deleted. Check your connection and try again.'),
  });

  const [picking, setPicking] = useState<{ anchor: HTMLElement; row: Projection } | null>(null);
  const changeStatus = useMutation({
    mutationFn: ({ row, status }: { row: Projection; status: Projection['status'] }) => updateProjection(row._id, { status }),
    onSuccess: (_saved, { row, status }) => {
      toast.success(`${row.client} marked ${STATUS_LABEL[status]}`);
      queryClient.invalidateQueries({ queryKey: ['projections'] });
    },
    onError: () => toast.error('Status not changed. Check your connection and try again.'),
  });

  const leadLink = (row: Projection) =>
    linkLeads && row.leadId ? (
      <MuiLink
        component={RouterLink}
        to={`/leads?lead=${row.leadId}`}
        underline="hover"
        sx={{ display: 'block', fontSize: 12, color: tokens.goldHover }}
      >
        {row.leadName && row.leadName !== row.client ? `Lead: ${row.leadName}` : 'Open lead'}
      </MuiLink>
    ) : null;

  return (
    <>
      {layout === 'table' ? (
        // Same as the Leads and Vendors tables: the whole table scrolls sideways together, nothing is fixed.
        <TableContainer
          component={Paper}
          sx={{
            borderRadius: '10px',
            border: `1px solid ${tokens.border}`,
            '&::-webkit-scrollbar': { height: 10 },
            '&::-webkit-scrollbar-thumb': { backgroundColor: tokens.borderStrong, borderRadius: 8 },
          }}
        >
          <Table sx={{ minWidth: 1400, '& td, & th': { px: 1.5, '&:first-of-type': { pl: 2 } }, '& th': { whiteSpace: 'nowrap' } }}>
            <TableHead>
              <TableRow>
                <TableCell>Client / Developer</TableCell>
                <TableCell>Project</TableCell>
                <TableCell>Service / Engagement</TableCell>
                <TableCell>Expected Closure Date</TableCell>
                <TableCell align="right">Projected Fee (₹)</TableCell>
                <TableCell>Expected Invoice Date</TableCell>
                <TableCell>Next Follow-up</TableCell>
                <TableCell>Remarks</TableCell>
                <TableCell>Source</TableCell>
                <TableCell>Status</TableCell>
                {canWrite ? <TableCell>Actions</TableCell> : null}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow
                  key={row._id}
                  hover
                  // The whole row opens the form. The pencil stays for keyboard use and for anyone who looks for it.
                  onClick={canWrite ? (event) => { if (!(event.target as HTMLElement).closest('a, button, [role="button"]')) onEdit(row); } : undefined}
                  sx={{
                    cursor: canWrite ? 'pointer' : 'default',
                    // Lost deals step back.
                    ...(row.status === 'lost' ? { '& td, & td p': { color: tokens.textMuted } } : null),
                  }}
                >
                  <TableCell sx={{ boxShadow: edge(row), minWidth: 190, maxWidth: 260 }}>
                    <Typography sx={{ fontSize: 14, lineHeight: 1.5, fontWeight: 650, color: tokens.text, overflowWrap: 'anywhere' }}>{row.client}</Typography>
                    {leadLink(row)}
                  </TableCell>
                  <TableCell sx={{ minWidth: 120, maxWidth: 220, overflowWrap: 'break-word' }}>{row.project || '-'}</TableCell>
                  <TableCell sx={{ minWidth: 150 }}>{row.service}</TableCell>
                  <TableCell><Day day={row.closureDate} mark={closureMark(row)} /></TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontSize: 14, fontWeight: 700, color: tokens.text, fontVariantNumeric: 'tabular-nums' }}>
                    {row.projectedFee === null ? '-' : inr(row.projectedFee)}
                  </TableCell>
                  <TableCell><Day day={row.invoiceDate} /></TableCell>
                  <TableCell><Day day={row.nextFollowUp} mark={followUpMark(row)} /></TableCell>
                  <TableCell sx={{ minWidth: 190, maxWidth: 300 }}>
                    <Tooltip title={row.remarks.length > 60 ? row.remarks : ''}>
                      <Box
                        sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere' }}
                      >
                        {row.remarks || '-'}
                      </Box>
                    </Tooltip>
                  </TableCell>
                  <TableCell sx={{ minWidth: 90, maxWidth: 180, overflowWrap: 'break-word' }}>{row.source || '-'}</TableCell>
                  <TableCell><StatusChip row={row} onOpen={canWrite ? (anchor) => setPicking({ anchor, row }) : undefined} /></TableCell>
                  {canWrite ? (
                    <TableCell>
                      <Actions row={row} onEdit={() => onEdit(row)} onDelete={() => setRemoving(row)} />
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Stack spacing={1.5}>
          {rows.map((row) => {
            const facts: [string, React.ReactNode][] = [
              ['Project', row.project || '-'],
              ['Service / Engagement', row.service],
              ['Expected Closure Date', <Day day={row.closureDate} mark={closureMark(row)} />],
              ['Projected Fee (₹)', <Box component="span" sx={{ fontSize: 15, fontWeight: 700 }}>{row.projectedFee === null ? '-' : inr(row.projectedFee)}</Box>],
              ['Expected Invoice Date', <Day day={row.invoiceDate} />],
              ['Next Follow-up', <Day day={row.nextFollowUp} mark={followUpMark(row)} />],
              ['Source', row.source || '-'],
            ];
            return (
              <Box
                key={row._id}
                sx={{ p: 2, border: `1px solid ${tokens.border}`, borderRadius: 2, bgcolor: tokens.panel, boxShadow: edge(row) }}
              >
                <Box sx={{ opacity: row.status === 'lost' ? 0.6 : 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1.5 }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontSize: 15, fontWeight: 700, color: tokens.text, overflowWrap: 'anywhere' }}>{row.client}</Typography>
                      {leadLink(row)}
                    </Box>
                    <StatusChip row={row} onOpen={canWrite ? (anchor) => setPicking({ anchor, row }) : undefined} />
                  </Box>
                  <Box sx={{ mt: 1.25, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
                    {facts.map(([label, value]) => (
                      <Box key={label} sx={{ minWidth: 0, fontSize: 13.5, overflowWrap: 'anywhere' }}>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{label}</Typography>
                        {value}
                      </Box>
                    ))}
                  </Box>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>Remarks</Typography>
                  <Typography sx={{ fontSize: 13.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{row.remarks || '-'}</Typography>
                </Box>
                {canWrite ? (
                  <Box sx={{ mt: 1, mb: -1, mr: -1, textAlign: 'right' }}>
                    <Actions row={row} onEdit={() => onEdit(row)} onDelete={() => setRemoving(row)} />
                  </Box>
                ) : null}
              </Box>
            );
          })}
        </Stack>
      )}

      <Menu open={Boolean(picking)} anchorEl={picking?.anchor} onClose={() => setPicking(null)}>
        {(Object.keys(STATUS_LABEL) as Projection['status'][]).map((status) => (
          <MenuItem
            key={status}
            selected={picking?.row.status === status}
            onClick={() => {
              if (picking && picking.row.status !== status) changeStatus.mutate({ row: picking.row, status });
              setPicking(null);
            }}
            sx={{ fontSize: 13.5, fontWeight: 600, color: STATUS_TONE[status].color }}
          >
            {STATUS_LABEL[status]}
          </MenuItem>
        ))}
      </Menu>

      <ConfirmDialog
        open={Boolean(removing)}
        title="Delete this projection?"
        description={
          removing
            ? `${[removing.client, removing.service].join(', ')} will be removed for everyone. This cannot be undone. If the deal did not happen, mark it Lost instead to keep the record.`
            : undefined
        }
        confirmLabel="Delete"
        tone="danger"
        loading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing._id)}
        onClose={() => setRemoving(null)}
      />
    </>
  );
};

export default ProjectionRows;
