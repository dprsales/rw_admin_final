import React, { useState } from 'react'
import {
  Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, TextField, Typography,
} from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-toastify'
import { createAdminRequirement } from '../../api/services'
import { REQUIREMENTS_KEY } from './RequirementsPanel'
import { BUDGET_BUY, BUDGET_RENT, RequirementRow, TYPE, UNIT, WANT, WHEN, WHO } from './requirementOptions'

const EMPTY = {
  name: '', phoneNumber: '', who: 'direct', want: 'buy', wantOther: '', propertyType: 'plot', typeOther: '', areas: '', bhk: '',
  sizeFrom: '', sizeTo: '', sizeUnit: 'sq_yd', budget: 'discuss', timeline: 'now', words: '', showPublic: false, consent: false,
}

/** For a person who told us on a call. If their number is in Leads, it links to that lead. */
export default function AddRequirementDialog({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: (id: string) => void }) {
  const queryClient = useQueryClient()
  const [f, setF] = useState(EMPTY)
  const [error, setError] = useState('')
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('')
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setF((s) => ({ ...s, [k]: value, ...(k === 'want' ? { budget: 'discuss' } : {}) }))
  }
  const monthly = f.want === 'rent' || f.want === 'lease'
  const home = ['apartment', 'villa', 'independent_house'].includes(f.propertyType)

  const add = useMutation({
    mutationFn: () => {
      const { areas, sizeFrom, sizeTo, sizeUnit, bhk, words, phoneNumber, wantOther, typeOther, ...rest } = f
      return createAdminRequirement({
        ...rest,
        phoneNumber: phoneNumber.replace(/\D/g, '').slice(-10),
        areas: areas.split(',').map((a) => a.trim()).filter(Boolean),
        ...(f.want === 'other' ? { wantOther: wantOther.trim() } : {}),
        ...(f.propertyType === 'other' ? { typeOther: typeOther.trim() } : {}),
        ...(sizeFrom ? { sizeFrom: Number(sizeFrom) } : {}),
        ...(sizeTo ? { sizeTo: Number(sizeTo) } : {}),
        ...(sizeFrom || sizeTo ? { sizeUnit } : {}),
        ...(home && bhk ? { bhk } : {}),
        ...(words.trim() ? { words: words.trim() } : {}),
      })
    },
    onSuccess: async (res: { ref: string }) => {
      toast.success(`${res.ref} saved`)
      await queryClient.invalidateQueries({ queryKey: REQUIREMENTS_KEY })
      const rows = queryClient.getQueryData<RequirementRow[]>(REQUIREMENTS_KEY) || []
      onSaved(rows.find((r) => r.ref === res.ref)?._id || '')
      setF(EMPTY)
      onClose()
    },
    onError: (e: any) => {
      const m = e?.response?.data?.message
      setError(Array.isArray(m) ? m[0] : m || 'Could not save. Please try again.')
    },
  })

  const save = () => {
    if (!f.name.trim()) return setError('Add the person’s name.')
    if (f.phoneNumber.replace(/\D/g, '').length < 10) return setError('Add a 10 digit phone number.')
    if (!f.areas.trim()) return setError('Add at least one area.')
    if (f.want === 'other' && !f.wantOther.trim()) return setError('Type what they are looking for.')
    if (f.propertyType === 'other' && !f.typeOther.trim()) return setError('Type the kind of property.')
    if (!f.consent) return setError('Confirm that we may contact them.')
    add.mutate()
  }
  const pick = (k: keyof typeof EMPTY, label: string, options: Record<string, string>) => (
    <TextField select size="small" label={label} value={f[k]} onChange={set(k)}>
      {Object.entries(options).map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
    </TextField>
  )

  return (
    <Dialog open={open} onClose={add.isPending ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>Add a requirement</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
          For someone who told you on a call. It waits for approval like the ones from the website.
        </Typography>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
          <TextField size="small" label="Name" value={f.name} onChange={set('name')} inputProps={{ maxLength: 120 }} />
          <TextField size="small" label="WhatsApp number" value={f.phoneNumber} onChange={set('phoneNumber')} inputProps={{ inputMode: 'tel', maxLength: 16 }} />
          {pick('want', 'Looking for', WANT)}
          {pick('propertyType', 'Property type', TYPE)}
          {f.want === 'other' && (
            <TextField size="small" autoFocus label="What are they looking for?" value={f.wantOther} onChange={set('wantOther')} inputProps={{ maxLength: 160 }} sx={{ gridColumn: '1 / -1' }} />
          )}
          {f.propertyType === 'other' && (
            <TextField size="small" autoFocus label="What kind of property?" value={f.typeOther} onChange={set('typeOther')} inputProps={{ maxLength: 80 }} sx={{ gridColumn: '1 / -1' }} />
          )}
          <TextField size="small" label="Areas (put a comma between them)" value={f.areas} onChange={set('areas')} sx={{ gridColumn: '1 / -1' }} />
          <Box sx={{ gridColumn: '1 / -1', display: 'grid', gap: 2, gridTemplateColumns: '1fr 1fr 1fr' }}>
            <TextField size="small" type="number" label="Size from" value={f.sizeFrom} onChange={set('sizeFrom')} inputProps={{ min: 0 }} />
            <TextField size="small" type="number" label="Size to" value={f.sizeTo} onChange={set('sizeTo')} inputProps={{ min: 0 }} />
            {pick('sizeUnit', 'Unit', UNIT)}
          </Box>
          {home && pick('bhk', 'Bedrooms', { '': 'Not sure', 1: '1 BHK', 2: '2 BHK', 3: '3 BHK', 4: '4 BHK', '5+': '5+ BHK' })}
          {pick('budget', monthly ? 'Monthly budget' : 'Budget', monthly ? BUDGET_RENT : BUDGET_BUY)}
          {pick('timeline', 'When', WHEN)}
          {pick('who', 'They are', WHO)}
          <TextField size="small" label="In their words (only our team sees this)" value={f.words} onChange={set('words')} multiline minRows={2} sx={{ gridColumn: '1 / -1' }} inputProps={{ maxLength: 1500 }} />
        </Box>
        <FormControlLabel sx={{ mt: 1.5 }} control={<Checkbox checked={f.consent} onChange={set('consent')} />} label={<Typography variant="body2">They agreed that we may contact them about this.</Typography>} />
        <FormControlLabel control={<Checkbox checked={f.showPublic} onChange={set('showPublic')} />} label={<Typography variant="body2">They agreed to show it on the website, without name or number.</Typography>} />
        {error && <Typography role="alert" variant="body2" color="error" sx={{ mt: 1.5 }}>{error}</Typography>}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} disabled={add.isPending}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={add.isPending}>{add.isPending ? 'Saving...' : 'Save'}</Button>
      </DialogActions>
    </Dialog>
  )
}
