import React, { useState } from 'react'
import {
  Alert, Box, Button, Checkbox, Drawer, FormControlLabel, IconButton, Link as MuiLink, Stack, TextField, Typography,
} from '@mui/material'
import { Close, ContentCopy, WhatsApp } from '@mui/icons-material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { toast } from 'react-toastify'
import { setAdminRequirementStatus, updateAdminRequirementText } from '../../api/services'
import { tokens } from '../../Theme/tokens'
import { RequirementStatus, REQUIREMENTS_KEY } from './RequirementsPanel'
import { BUDGET_BUY, BUDGET_RENT, RequirementRow, TYPE, WANT, WHEN, WHO } from './requirementOptions'

const SITE = 'https://www.rajivwilliams.com'
const errorText = (err: any, fallback: string) => {
  const m = err?.response?.data?.message
  return Array.isArray(m) ? m[0] : m || fallback
}
const day = (v?: string) => (v ? new Date(v).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '')

const Heading = ({ children }: { children: React.ReactNode }) => (
  <Typography component="h3" sx={{ fontSize: 15, fontWeight: 700, color: tokens.text, mb: 1.25 }}>{children}</Typography>
)
const Fact = ({ label, value }: { label: string; value?: string }) =>
  value ? (
    <>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{value}</Typography>
    </>
  ) : null
const Facts = ({ children }: { children: React.ReactNode }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: '130px 1fr', columnGap: 2, rowGap: 0.75 }}>{children}</Box>
)
const Phone = ({ phone, leadId }: { phone: string; leadId?: string }) => (
  <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap" sx={{ mt: 1.25 }}>
    <MuiLink href={`tel:+91${phone}`} underline="hover" variant="body2">Call {phone}</MuiLink>
    <MuiLink href={`https://wa.me/91${phone}`} target="_blank" rel="noopener noreferrer" underline="hover" variant="body2" sx={{ display: 'inline-flex', gap: 0.5, alignItems: 'center' }}>
      <WhatsApp sx={{ fontSize: 16 }} /> WhatsApp
    </MuiLink>
    {leadId && <MuiLink component={Link} to={`/leads?lead=${leadId}`} underline="hover" variant="body2">Open in Leads</MuiLink>}
  </Stack>
)

/** One requirement: who asked, what the website will say, approve or close, and owner replies. */
export default function RequirementDrawer({ row, onClose }: { row: RequirementRow; onClose: () => void }) {
  const queryClient = useQueryClient()
  const first = {
    title: row.publicText.title,
    areas: row.publicText.areas.join(', '),
    size: row.publicText.size || '',
    budget: row.publicText.budget || '',
    when: row.publicText.when || '',
    details: row.publicText.details || '',
  }
  const [saved, setSaved] = useState(first)
  const [text, setText] = useState(first)
  const [agreed, setAgreed] = useState(false)
  const changed = JSON.stringify(text) !== JSON.stringify(saved)
  const refresh = () => queryClient.invalidateQueries({ queryKey: REQUIREMENTS_KEY })
  const saveText = async () => {
    await updateAdminRequirementText(row._id, { ...text, areas: text.areas.split(',').map((a) => a.trim()).filter(Boolean) })
    setSaved(text)
  }

  const save = useMutation({
    mutationFn: saveText,
    onSuccess: () => { toast.success('Website text saved'); refresh() },
    onError: (e) => toast.error(errorText(e, 'Could not save the text')),
  })
  const move = useMutation({
    mutationFn: async (to: { status: string; closeReason?: string }) => {
      if (changed && to.status === 'live') await saveText()
      return setAdminRequirementStatus(row._id, { ...to, ...(to.status === 'live' && agreed ? { agreedOnCall: true } : {}) })
    },
    onSuccess: (_r, to) => {
      toast.success(to.status === 'live' ? `${row.ref} is live on the website` : `${row.ref} updated`)
      refresh()
    },
    onError: (e) => { toast.error(errorText(e, 'Could not change this')); refresh() },
  })

  const link = `${SITE}/requirements/${row.ref.toLowerCase()}`
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      toast.success('Link copied')
    } catch {
      toast.error('Could not copy. Select the link and copy it.')
    }
  }
  const field = (key: keyof typeof text, label: string, max: number, extra = {}) => (
    <TextField
      size="small" fullWidth label={label} value={text[key]} inputProps={{ maxLength: max }}
      onChange={(e) => setText((t) => ({ ...t, [key]: e.target.value }))} {...extra}
    />
  )
  const busy = move.isPending || save.isPending
  const budget = row.budget ? { ...BUDGET_BUY, ...BUDGET_RENT }[row.budget] : ''

  return (
    <Drawer anchor="right" open onClose={onClose} sx={{ zIndex: (th) => th.zIndex.modal + 1 }} PaperProps={{ sx: { width: '100%', maxWidth: 560, bgcolor: tokens.panel, backgroundImage: 'none' } }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 3, py: 2, borderBottom: `1px solid ${tokens.border}` }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Typography component="h2" sx={{ fontSize: 18, fontWeight: 700 }}>{row.ref}</Typography>
          <RequirementStatus row={row} />
        </Stack>
        <IconButton onClick={onClose} aria-label="Close"><Close /></IconButton>
      </Stack>

      <Stack spacing={3.5} sx={{ px: 3, py: 3, overflowY: 'auto', flex: 1 }}>
        <Box component="section">
          <Heading>The person</Heading>
          <Facts>
            <Fact label="Name" value={row.name} />
            <Fact label="Email" value={row.email} />
            <Fact label="They are" value={WHO[row.who]} />
            <Fact label="Added by" value={row.addedBy} />
          </Facts>
          <Phone phone={row.phone} leadId={row.leadId} />
        </Box>

        <Box component="section">
          <Heading>What they asked for</Heading>
          <Facts>
            <Fact label="Looking for" value={`${row.wantOther || WANT[row.want]}, ${row.typeOther || TYPE[row.propertyType]}${row.bhk ? `, ${row.bhk} BHK` : ''}`} />
            <Fact label="Location" value={row.areas.join(', ')} />
            <Fact label="Size" value={row.sizeText} />
            <Fact label="Budget" value={budget} />
            <Fact label="When" value={row.timeline ? WHEN[row.timeline] : ''} />
            <Fact label="Purpose" value={row.purpose} />
            <Fact label="Also" value={row.alsoDeal ? 'Has a property to sell' : ''} />
            <Fact label="In their words" value={row.words} />
            <Fact label="Shared on" value={row.channel} />
          </Facts>
          {row.large && row.status !== 'closed' && (
            <Alert severity="warning" sx={{ mt: 2 }}>1 acre or more. Ask a senior person before you show it.</Alert>
          )}
        </Box>

        <Box component="section">
          <Heading>What the website shows</Heading>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Only this text is public. Do not add a name, phone number or email.
          </Typography>
          <Stack spacing={2}>
            {field('title', 'Title', 90)}
            {field('areas', 'Location (put a comma between areas)', 400)}
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              {field('size', 'Size', 60)}
              {field('budget', 'Budget', 60)}
            </Stack>
            {field('when', 'When they need it', 60)}
            {field('details', 'Extra detail, for example: HMDA approved, east facing', 220, { multiline: true, minRows: 2 })}
          </Stack>
          {changed && (
            <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
              <Button size="small" variant="outlined" disabled={busy || !text.title.trim() || !text.areas.trim()} onClick={() => save.mutate()}>Save text</Button>
              <Button size="small" onClick={() => setText(saved)}>Undo changes</Button>
            </Stack>
          )}
          {row.status === 'live' && (
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 2 }}>
              <MuiLink href={link} target="_blank" rel="noopener noreferrer" variant="body2" sx={{ overflowWrap: 'anywhere' }}>{link.replace('https://', '')}</MuiLink>
              <IconButton size="small" onClick={copy} aria-label="Copy link"><ContentCopy sx={{ fontSize: 16 }} /></IconButton>
              {row.expiresAt && <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>until {day(row.expiresAt)}</Typography>}
            </Stack>
          )}
        </Box>

        {(row.replies.length > 0 || row.status === 'live') && (
          <Box component="section">
            <Heading>Owner replies</Heading>
            {row.replies.length === 0 && <Typography variant="body2" color="text.secondary">No one has replied yet.</Typography>}
            <Stack divider={<Box sx={{ borderTop: `1px solid ${tokens.border}` }} />} spacing={2}>
              {[...row.replies].reverse().map((r) => (
                <Box key={r._id}>
                  <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.75 }}>
                    {r.name}, {r.who}{!r.seen && <Box component="span" sx={{ color: tokens.goldText, ml: 1 }}>New</Box>}
                  </Typography>
                  <Facts>
                    <Fact label="Where" value={r.area} />
                    <Fact label="Bedrooms" value={r.bhk ? `${r.bhk} BHK` : ''} />
                    <Fact label="Size" value={r.size} />
                    <Fact label="Price" value={r.price} />
                    <Fact label="Note" value={r.note} />
                    <Fact label="Fee terms" value={r.feeTermsText ? 'Agreed' : 'Not asked (broker)'} />
                    <Fact label="Received" value={day(r.createdAt)} />
                  </Facts>
                  <Phone phone={r.phone} leadId={r.leadId} />
                </Box>
              ))}
            </Stack>
          </Box>
        )}
      </Stack>

      <Box sx={{ px: 3, py: 2, borderTop: `1px solid ${tokens.border}` }}>
        {row.status !== 'live' && (
          row.showPublic ? (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>They agreed to show it. {row.showPublicBy}.</Typography>
          ) : (
            <FormControlLabel
              sx={{ mb: 1, alignItems: 'flex-start', '& .MuiCheckbox-root': { py: 0 } }}
              control={<Checkbox checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />}
              label={<Typography variant="body2">I called them, and they agreed to show it on the website without their name or number.</Typography>}
            />
          )
        )}
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          {row.status === 'live' ? (
            <>
              <Button variant="contained" disabled={busy} onClick={() => move.mutate({ status: 'closed', closeReason: 'found' })}>Close: found</Button>
              <Button variant="outlined" disabled={busy} onClick={() => move.mutate({ status: 'closed', closeReason: 'withdrawn' })}>Close: withdrawn</Button>
              <Button disabled={busy} onClick={() => move.mutate({ status: 'waiting' })}>Take off the website</Button>
            </>
          ) : (
            <>
              <Button variant="contained" disabled={busy || (!row.showPublic && !agreed)} onClick={() => move.mutate({ status: 'live' })}>
                {row.status === 'waiting' ? 'Show on website' : 'Show again for 45 days'}
              </Button>
              {row.status === 'waiting' && <Button disabled={busy} onClick={() => move.mutate({ status: 'closed', closeReason: 'found' })}>Close: found</Button>}
              {row.status === 'waiting' && <Button color="error" disabled={busy} onClick={() => move.mutate({ status: 'declined' })}>Decline</Button>}
            </>
          )}
        </Stack>
      </Box>
    </Drawer>
  )
}
