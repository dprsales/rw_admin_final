import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { getSalesPeople, handLeadToSales, type SalesPerson } from '../../api/services';
import type { Lead } from './Leads';

/**
 * M5 Hand to sales (Branding and Marketing). Pick one salesperson and leave a short note.
 * People not ticked on the lead's project are shown but cannot be picked, because the lead
 * would not show on their desk. The API checks the same rules.
 */
const HandToSalesDialog: React.FC<{
  lead: Lead;
  open: boolean;
  onClose: () => void;
  onDone?: () => void;
}> = ({ lead, open, onClose, onDone }) => {
  const queryClient = useQueryClient();
  const [person, setPerson] = useState<SalesPerson | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setPerson(null);
    setNote('');
    setError('');
  }, [open]);

  const peopleQuery = useQuery({
    queryKey: ['sales-people'],
    queryFn: getSalesPeople,
    enabled: open,
    staleTime: 60_000,
  });

  const projectId = lead.projectId ? String(lead.projectId) : '';
  const canTake = (p: SalesPerson) => !projectId || !p.projectIds.length || p.projectIds.includes(projectId);
  const people = useMemo(
    () =>
      [...(peopleQuery.data || [])]
        .filter((p) => p._id !== String(lead.ownerId || ''))
        .sort((a, b) => Number(canTake(b)) - Number(canTake(a)) || a.name.localeCompare(b.name)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [peopleQuery.data, projectId, lead.ownerId],
  );

  const mutation = useMutation({
    mutationFn: () => handLeadToSales(lead._id, { ownerId: person!._id, ...(note.trim() ? { note: note.trim() } : {}) }),
    onSuccess: () => {
      toast.success(`Handed to ${person?.name || 'sales'}`);
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['lead-activities'] });
      onClose();
      onDone?.();
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message;
      setError(Array.isArray(msg) ? msg.join(', ') : msg || 'Could not hand this lead to sales.');
    },
  });

  return (
    <Dialog open={open} onClose={() => !mutation.isPending && onClose()} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 700 }}>Hand to sales</DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {lead.name} becomes the salesperson's lead and shows on their sales desk. The timeline keeps
          who handed it and your note.
        </Typography>
        {error ? (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        ) : null}
        <Box sx={{ display: 'grid', gap: 2 }}>
          <Autocomplete
            size="small"
            options={people}
            value={person}
            onChange={(_e, next) => setPerson(next)}
            getOptionLabel={(p) => p.name}
            getOptionDisabled={(p) => !canTake(p)}
            isOptionEqualToValue={(a, b) => a._id === b._id}
            loading={peopleQuery.isLoading}
            noOptionsText={peopleQuery.isError ? 'Could not load salespeople' : 'No salesperson found'}
            renderOption={(props, p) => (
              <li {...props} key={p._id}>
                <Box>
                  <Typography variant="body2">{p.name}</Typography>
                  {!canTake(p) ? (
                    <Typography variant="caption" color="text.secondary">
                      Not on {lead.projectName || 'this project'}
                    </Typography>
                  ) : null}
                </Box>
              </li>
            )}
            renderInput={(params) => <TextField {...params} label="Salesperson" placeholder="Search name" />}
          />
          <TextField
            label="Handover note (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 1000))}
            placeholder="What they want, budget, best time to call"
            multiline
            minRows={3}
            size="small"
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={mutation.isPending}>
          Cancel
        </Button>
        <Button variant="contained" disabled={!person || mutation.isPending} onClick={() => mutation.mutate()}>
          {mutation.isPending ? 'Handing...' : 'Hand to sales'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default HandToSalesDialog;
