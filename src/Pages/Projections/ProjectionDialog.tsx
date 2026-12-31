import React, { useEffect, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  MenuItem,
  TextField,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import DateField from '../../Components/Inputs/DateField';
import {
  createProjection,
  getLeads,
  updateProjection,
  type Projection,
  type ProjectionInput,
  type ProjectionStatus,
} from '../../api/services';
import { tokens } from '../../Theme/tokens';
import type { Lead } from '../Leads/Leads';
import { ProjectNameField, SourcePicker } from './ProjectionPickers';
import { PROJECTION_SERVICES, STATUS_LABEL, feeWords, fromLead } from './projectionView';

const EMPTY: ProjectionInput = {
  client: '',
  project: '',
  service: '',
  closureDate: '',
  projectedFee: null,
  invoiceDate: '',
  nextFollowUp: '',
  remarks: '',
  source: '',
  status: 'open',
  leadId: null,
};

type LinkedLead = { _id: string; name: string; phoneNumber?: string };

type Props = {
  open: boolean;
  onClose: () => void;
  /** Set when editing. */
  row?: Projection | null;
  /** Set when adding from a lead: filled from it, and always linked to it. */
  lead?: Lead;
  /** Offer the lead search (only for people who can open Leads). */
  canPickLead?: boolean;
};

const Part: React.FC<{ children: string }> = ({ children }) => (
  <Typography
    className="full"
    component="h3"
    sx={{ fontSize: 13.5, fontWeight: 700, color: tokens.goldHover, borderTop: `1px solid ${tokens.border}`, pt: 2, mt: 0.5 }}
  >
    {children}
  </Typography>
);

const ProjectionDialog: React.FC<Props> = ({ open, onClose, row, lead, canPickLead = false }) => {
  const phone = useMediaQuery(useTheme().breakpoints.down('sm'));
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ProjectionInput>(EMPTY);
  const [linked, setLinked] = useState<LinkedLead | null>(null);
  const [typed, setTyped] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    if (row) {
      const next = { ...EMPTY };
      (Object.keys(EMPTY) as (keyof ProjectionInput)[]).forEach((key) => {
        (next as any)[key] = row[key] ?? EMPTY[key];
      });
      setForm(next);
      setLinked(row.leadId ? { _id: row.leadId, name: row.leadName || 'Linked lead' } : null);
    } else {
      setForm(lead ? { ...EMPTY, ...fromLead(lead), leadId: lead._id } : EMPTY);
      setLinked(null);
    }
    setTyped('');
    setQuery('');
    save.reset();
    // Only when the window opens or shows another row.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, row?._id, lead?._id]);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(typed.trim()), 300);
    return () => clearTimeout(timer);
  }, [typed]);

  const pick = canPickLead && !lead;
  const leadsQuery = useQuery({
    queryKey: ['projection-lead-search', query],
    queryFn: () =>
      getLeads({ limit: 10, includeMarketing: true, ...(/^[+\d\s-]+$/.test(query) ? { phone: query } : { q: query }) }),
    enabled: open && pick && query.length >= 2,
  });
  const found: Lead[] = query.length >= 2 ? leadsQuery.data?.leads || [] : [];

  const set = (patch: Partial<ProjectionInput>) => setForm((current) => ({ ...current, ...patch }));

  /** Fills only what is still empty, so nothing already typed is lost. */
  const chooseLead = (next: Lead | LinkedLead | null) => {
    setLinked(next ? { _id: next._id, name: next.name, phoneNumber: next.phoneNumber } : null);
    if (!next) return set({ leadId: null });
    const known = fromLead(next as Lead);
    setForm((current) => ({
      ...current,
      leadId: next._id,
      client: current.client || known.client,
      project: current.project || known.project,
      service: current.service || known.service,
      source: current.source || known.source,
    }));
  };

  const save = useMutation({
    mutationFn: () => (row ? updateProjection(row._id, form) : createProjection(form)),
    onSuccess: () => {
      toast.success(row ? 'Projection saved' : 'Projection added');
      queryClient.invalidateQueries({ queryKey: ['projections'] });
      onClose();
    },
  });
  const problem = (save.error as any)?.response?.data?.message;
  const services =
    form.service && !PROJECTION_SERVICES.includes(form.service) ? [form.service, ...PROJECTION_SERVICES] : PROJECTION_SERVICES;

  return (
    <Dialog open={open} onClose={() => !save.isPending && onClose()} fullWidth maxWidth="sm" fullScreen={phone}>
      <DialogTitle>
        {row ? 'Edit projection' : 'Add projection'}
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
          Only client and service are needed. Add the rest when you know it.
        </Typography>
      </DialogTitle>
      <DialogContent>
        <Box
          component="form"
          id="projection-form"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
          sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, pt: 1, '& .full': { gridColumn: '1 / -1' } }}
        >
          {pick ? (
            <Autocomplete<Lead | LinkedLead>
              className="full"
              size="small"
              options={found}
              value={linked}
              onChange={(_event, next) => chooseLead(next)}
              onInputChange={(_event, text, reason) => setTyped(reason === 'input' ? text : '')}
              filterOptions={(options) => options}
              getOptionLabel={(option) => option.name || ''}
              isOptionEqualToValue={(a, b) => a._id === b._id}
              loading={leadsQuery.isFetching}
              noOptionsText={
                query.length < 2 ? 'Type a name or phone number' : leadsQuery.isError ? 'Leads could not be searched' : 'No lead found'
              }
              renderOption={(props, option) => (
                <Box component="li" {...props} key={option._id} sx={{ display: 'block !important' }}>
                  <Typography variant="body2" fontWeight={600}>{option.name}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {[option.phoneNumber, (option as Lead).projectName].filter(Boolean).join(' · ')}
                  </Typography>
                </Box>
              )}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Lead (optional)"
                  placeholder="Search by name or phone"
                  helperText="Links it to that lead and fills the empty boxes."
                />
              )}
            />
          ) : null}

          <TextField
            size="small"
            label="Client / Developer"
            value={form.client}
            onChange={(event) => set({ client: event.target.value })}
            inputProps={{ maxLength: 200 }}
            required
          />
          <ProjectNameField value={form.project} onChange={(project) => set({ project })} />
          <TextField
            select
            size="small"
            label="Service / Engagement"
            value={form.service}
            onChange={(event) => set({ service: event.target.value })}
            required
          >
            {services.map((name) => (
              <MenuItem key={name} value={name}>{name}</MenuItem>
            ))}
          </TextField>
          <SourcePicker value={form.source} onChange={(source) => set({ source })} />
          <Part>Fee and dates</Part>
          <TextField
            size="small"
            label="Projected Fee"
            value={form.projectedFee === null ? '' : new Intl.NumberFormat('en-IN').format(form.projectedFee)}
            onChange={(event) => {
              const digits = event.target.value.replace(/\D/g, '').slice(0, 12);
              set({ projectedFee: digits ? Number(digits) : null });
            }}
            placeholder="e.g. 5,00,000"
            helperText={feeWords(form.projectedFee)}
            inputProps={{ inputMode: 'numeric' }}
            InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }}
          />
          <DateField label="Expected Closure Date" value={form.closureDate} onChange={(closureDate) => set({ closureDate })} />
          <DateField label="Expected Invoice Date" value={form.invoiceDate} onChange={(invoiceDate) => set({ invoiceDate })} />
          <DateField label="Next Follow-up" value={form.nextFollowUp} onChange={(nextFollowUp) => set({ nextFollowUp })} />
          <TextField
            select
            className="full"
            size="small"
            label="Status"
            value={form.status}
            onChange={(event) => set({ status: event.target.value as ProjectionStatus })}
          >
            {(Object.keys(STATUS_LABEL) as ProjectionStatus[]).map((value) => (
              <MenuItem key={value} value={value}>{STATUS_LABEL[value]}</MenuItem>
            ))}
          </TextField>
          <TextField
            className="full"
            size="small"
            label="Remarks"
            value={form.remarks}
            onChange={(event) => set({ remarks: event.target.value })}
            inputProps={{ maxLength: 2000 }}
            multiline
            minRows={2}
          />
          {save.isError ? (
            <Alert severity="error" className="full">
              {(Array.isArray(problem) ? problem[0] : problem) || 'Not saved. Check your connection and try again.'}
            </Alert>
          ) : null}
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={save.isPending}>Cancel</Button>
        <Button
          type="submit"
          form="projection-form"
          variant="contained"
          disabled={!form.client.trim() || !form.service || save.isPending}
        >
          {save.isPending ? 'Saving…' : row ? 'Save' : 'Add projection'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ProjectionDialog;
