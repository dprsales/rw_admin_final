import React, { useMemo, useState } from 'react'
import {
  Box, Button, Chip, Divider, InputAdornment, Paper, Stack, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import { Add, Search } from '@mui/icons-material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getAdminRequirements, markAdminRequirementSeen } from '../../api/services'
import EmptyState from '../../Components/EmptyState'
import { TableSkeleton } from '../../Components/LoadingState'
import { tokens } from '../../Theme/tokens'
import { ChipTone, NEUTRAL_TONE, STATUS_TONE, ToneChip } from './listingStatus'
import RequirementDrawer from './RequirementDrawer'
import AddRequirementDialog from './AddRequirementDialog'
import { CLOSED_WHY, RequirementRow } from './requirementOptions'

export const REQUIREMENTS_KEY = ['admin-requirements']
export const useRequirements = () =>
  useQuery<RequirementRow[]>({ queryKey: REQUIREMENTS_KEY, queryFn: getAdminRequirements })

const STATUS: Record<RequirementRow['status'], { label: string; tone: ChipTone }> = {
  waiting: { label: 'Waiting', tone: STATUS_TONE.pending },
  live: { label: 'Live', tone: STATUS_TONE.approved },
  closed: { label: 'Closed', tone: STATUS_TONE.sold },
  declined: { label: 'Declined', tone: NEUTRAL_TONE },
}

export function RequirementStatus({ row, size }: { row: RequirementRow; size?: 'small' | 'medium' }) {
  const s = STATUS[row.status]
  const why = row.status === 'closed' && row.closeReason ? `: ${CLOSED_WHY[row.closeReason]}` : ''
  return <ToneChip tone={s.tone} label={`${s.label}${why}`} size={size} />
}

const day = (v?: string) => (v ? new Date(v).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '-')

/** What people are looking for. Nothing shows on the website until someone here approves it. */
export default function RequirementsPanel() {
  const queryClient = useQueryClient()
  const { data, isPending, error } = useRequirements()
  const [status, setStatus] = useState<'all' | RequirementRow['status']>('all')
  const [search, setSearch] = useState('')
  const [openId, setOpenId] = useState('')
  const [adding, setAdding] = useState(false)
  const rows = data || []
  const open = rows.find((r) => r._id === openId) || null

  const seen = useMutation({
    mutationFn: markAdminRequirementSeen,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: REQUIREMENTS_KEY }),
  })
  // Replies count as read once the team closes the panel, so the "new" marks stay visible while reading.
  const close = () => {
    if (open?.newReplies) seen.mutate(open._id)
    setOpenId('')
  }

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) =>
      (status === 'all' || r.status === status) &&
      (!q || [r.ref, r.name, r.phone, r.publicText.title, ...r.areas].some((v) => String(v || '').toLowerCase().includes(q))))
  }, [rows, search, status])

  if (isPending) return <Paper sx={{ borderRadius: 3, overflow: 'hidden' }}><TableSkeleton rows={6} columns={6} /></Paper>
  if (error) {
    return (
      <Paper sx={{ p: 4, borderRadius: 3 }}>
        <Typography color="error">Could not load the requirements. Please refresh the page.</Typography>
      </Paper>
    )
  }

  return (
    <>
      <Paper sx={{ borderRadius: 3, overflow: 'hidden' }}>
        <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search number, name, phone or area"
            size="small"
            sx={{ width: { xs: '100%', sm: 320 } }}
            InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }}
          />
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center">
            {(['all', 'waiting', 'live', 'closed', 'declined'] as const).map((v) => (
              <Chip
                key={v}
                label={`${v === 'all' ? 'All' : STATUS[v].label} · ${v === 'all' ? rows.length : rows.filter((r) => r.status === v).length}`}
                onClick={() => setStatus(v)}
                color={status === v ? 'primary' : 'default'}
                variant={status === v ? 'filled' : 'outlined'}
              />
            ))}
            <Button variant="contained" startIcon={<Add />} onClick={() => setAdding(true)}>Add requirement</Button>
          </Stack>
        </Box>
        <Divider />
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Number</TableCell>
                <TableCell>Looking for</TableCell>
                <TableCell>Person</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Owner replies</TableCell>
                <TableCell>Received</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {shown.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6}>
                    <EmptyState
                      title={rows.length ? 'Nothing matches' : 'No requirements yet'}
                      description={rows.length
                        ? 'Try another search or status.'
                        : 'When someone tells us what property they want, it appears here for a call and approval.'}
                    />
                  </TableCell>
                </TableRow>
              )}
              {shown.map((r) => (
                <TableRow
                  key={r._id}
                  hover
                  tabIndex={0}
                  aria-label={`Open ${r.ref}`}
                  onClick={() => setOpenId(r._id)}
                  onKeyDown={(e) => { if (e.key === 'Enter') setOpenId(r._id) }}
                  sx={{ cursor: 'pointer', '& td': { py: 1.25 }, '&:focus-visible': { outline: `2px solid ${tokens.gold}`, outlineOffset: -2 } }}
                >
                  <TableCell sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{r.ref}</TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{r.publicText.title}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {[r.typeOther, r.areas.join(', '), r.sizeText].filter(Boolean).join(' · ')}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{r.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{r.phone}</Typography>
                  </TableCell>
                  <TableCell><RequirementStatus row={r} /></TableCell>
                  <TableCell>
                    {r.newReplies ? (
                      <Typography variant="body2" sx={{ color: tokens.goldText, fontWeight: 600 }}>{r.newReplies} new</Typography>
                    ) : (
                      <Typography variant="body2" color="text.secondary">{r.replies.length || 'None yet'}</Typography>
                    )}
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{day(r.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
      {open && <RequirementDrawer key={open._id} row={open} onClose={close} />}
      <AddRequirementDialog open={adding} onClose={() => setAdding(false)} onSaved={setOpenId} />
    </>
  )
}
