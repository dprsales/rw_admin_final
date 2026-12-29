import React, { useEffect, useState } from 'react'
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material'
import { tokens } from '../../Theme/tokens'

/** Same values as the API (merchandising_backend property.schema.ts). */
export type ListingStatus = 'pending' | 'changes_requested' | 'rejected' | 'approved' | 'sold' | 'rented'

/** Filter / display order: work to do first, then live, then closed, then refused. */
export const STATUS_ORDER: ListingStatus[] = ['pending', 'changes_requested', 'approved', 'sold', 'rented', 'rejected']

export const STATUS_LABEL: Record<ListingStatus, string> = {
  pending: 'Waiting for review',
  changes_requested: 'Changes requested',
  rejected: 'Rejected',
  approved: 'Live',
  sold: 'Sold',
  rented: 'Rented',
}

/** Short labels for filter chips. */
export const STATUS_SHORT: Record<ListingStatus, string> = {
  pending: 'Waiting',
  changes_requested: 'Changes requested',
  rejected: 'Rejected',
  approved: 'Live',
  sold: 'Sold',
  rented: 'Rented',
}

export const STATUS_TONE: Record<ListingStatus, { fg: string; bg: string; border: string }> = {
  pending: { fg: tokens.warningText, bg: tokens.warningSoft, border: tokens.warning },
  changes_requested: { fg: tokens.infoText, bg: tokens.infoSoft, border: tokens.info },
  rejected: { fg: tokens.dangerText, bg: tokens.dangerSoft, border: tokens.danger },
  approved: { fg: tokens.successText, bg: tokens.successSoft, border: tokens.success },
  // Own colours so closed listings never look like Waiting (amber) or Live (green).
  sold: { fg: '#C9B6F2', bg: 'rgba(139,108,214,0.18)', border: '#8B6CD6' },
  rented: { fg: '#8FD8CE', bg: 'rgba(42,157,143,0.18)', border: '#2A9D8F' },
}

export const statusLabel = (status?: string) => STATUS_LABEL[status as ListingStatus] || status || '-'

export type ChipTone = { fg: string; bg: string; border: string }
export const NEUTRAL_TONE: ChipTone = { fg: tokens.textMuted, bg: tokens.overlay, border: tokens.border }

export function StatusChip({ status, size = 'small' }: { status?: string; size?: 'small' | 'medium' }) {
  return <ToneChip tone={STATUS_TONE[status as ListingStatus] || NEUTRAL_TONE} label={statusLabel(status)} size={size} />
}

/** The status pill itself, shared with the Requirements tab. */
export function ToneChip({ tone, label, size = 'small' }: { tone: ChipTone; label: string; size?: 'small' | 'medium' }) {
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        px: size === 'small' ? 1 : 1.25,
        height: size === 'small' ? 24 : 28,
        borderRadius: 999,
        border: `1px solid ${tone.border}`,
        bgcolor: tone.bg,
        color: tone.fg,
        fontSize: size === 'small' ? 12 : 13,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        lineHeight: 1,
      }}
    >
      <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: tone.fg, flexShrink: 0 }} />
      {label}
    </Box>
  )
}

export type StatusAction = {
  to: ListingStatus
  label: string
  /** Request changes needs a note; reject takes an optional one. */
  note?: 'required' | 'optional'
  color: 'success' | 'warning' | 'error' | 'primary' | 'info'
  help: string
}

/**
 * Every other status, so admin can move a listing forward or back.
 * The first one is the main button for that status. Sold only for Sale, rented only for Rent.
 */
export function statusActions(status: ListingStatus, listingType?: string, wentLive?: boolean): StatusAction[] {
  const closedBefore = status === 'sold' || status === 'rented'
  const all: Record<ListingStatus, StatusAction> = {
    approved: closedBefore
      ? { to: 'approved', label: 'Put back live', color: 'success', help: 'Back on the active list. No owner email.' }
      : { to: 'approved', label: 'Accept listing', color: 'success', help: 'Goes live on the website and the owner is emailed.' },
    pending: { to: 'pending', label: 'Back to waiting', color: 'warning', help: 'Off the website and back in the review queue. No owner email.' },
    changes_requested: {
      to: 'changes_requested',
      label: 'Request changes',
      note: 'required',
      color: 'info',
      help: 'Off the website. The owner gets your note, fixes it and resubmits.',
    },
    sold: { to: 'sold', label: 'Mark as sold', color: 'primary', help: 'Deal done. Off the active list, the page shows Sold. No owner email.' },
    rented: { to: 'rented', label: 'Mark as rented', color: 'primary', help: 'Tenant found. Off the active list, the page shows Rented. No owner email.' },
    rejected: { to: 'rejected', label: 'Reject listing', note: 'optional', color: 'error', help: 'Final. Off the website and the owner cannot resubmit it.' },
  }
  const close: ListingStatus = listingType === 'Rent' ? 'rented' : 'sold'
  // Main button first, then the rest in a steady order.
  const primary: ListingStatus = status === 'approved' ? close : 'approved'
  const order: ListingStatus[] = [primary, 'approved', 'pending', 'changes_requested', close, 'rejected']
  // Sold / rented only for a listing that is or was live: a never-published listing cannot have closed through us.
  const canClose = status === 'approved' || status === 'sold' || status === 'rented' || !!wentLive
  return order
    .filter((to) => canClose || (to !== 'sold' && to !== 'rented'))
    .filter((to, i, list) => to !== status && list.indexOf(to) === i)
    .map((to) => all[to])
}

/** Note dialog for Request changes (note required) and Reject (note optional). */
export function StatusNoteDialog({
  action,
  count = 1,
  loading,
  onClose,
  onConfirm,
}: {
  action: StatusAction | null
  count?: number
  loading?: boolean
  onClose: () => void
  onConfirm: (note: string) => void
}) {
  const [note, setNote] = useState('')
  useEffect(() => {
    if (action) setNote('')
  }, [action])
  const required = action?.note === 'required'
  const plural = count > 1 ? ` (${count} listings)` : ''
  return (
    <Dialog open={!!action} onClose={loading ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{action ? `${action.label}${plural}` : ''}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ color: tokens.textMuted, mb: 2 }}>{action?.help}</Typography>
        <TextField
          autoFocus
          fullWidth
          multiline
          minRows={3}
          required={required}
          label={required ? 'What should the owner change? (emailed to them)' : 'Reason (optional, emailed to the owner)'}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          inputProps={{ maxLength: 500 }}
          helperText={`${note.length}/500`}
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={loading} sx={{ color: tokens.textMuted }}>Cancel</Button>
        <Button
          variant="contained"
          color={action?.color === 'error' ? 'error' : action?.color === 'info' ? 'info' : 'primary'}
          disabled={loading || (required && !note.trim())}
          startIcon={loading ? <CircularProgress size={14} color="inherit" /> : undefined}
          onClick={() => onConfirm(note.trim())}
        >
          {action?.label}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
