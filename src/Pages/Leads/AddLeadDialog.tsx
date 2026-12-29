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
  Grid,
  TextField,
} from '@mui/material';
import Cookies from 'js-cookie';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import {
  addLeadSource,
  addStaffLead,
  checkLeadPhone,
  getLeadSources,
  type LeadSourceOption,
  getAssignableLeadOwners,
  getTransferPartners,
  type AssignableOwner,
  type TransferPartner,
} from '../../api/services';
import {
  CRM_SOURCE_LABEL,
  STAGE_OPTIONS,
  STAGE_LABEL,
  MARKETING_STAGE_OPTIONS,
  FORM_TRACK_LABEL,
  LOST_REASON_OPTIONS,
  TEMPERATURE_OPTIONS,
  stageDeskLabel,
} from './Leads';
import ProjectPicker, { useMyProjects, type PickedProject } from '../../Components/Inputs/ProjectPicker';

const CRM_SOURCE_OPTIONS = [
  'manual',
  'meta',
  'google',
  'channel_partner',
  'referral',
  'walk_in',
  'whatsapp',
  'website',
  'other',
] as const;

/** Partner transfer = the channel partner (person) who passed us the lead, not a project. */
function partnerLabel(p: TransferPartner): string {
  const extra = [p.agencyName, p.city].filter(Boolean).join(', ');
  const pending = p.status === 'approved' ? '' : ' · not approved yet';
  return `${p.name}${extra ? ` (${extra})` : ''}${pending}`;
}

type AddLeadDialogProps = {
  open: boolean;
  onClose: () => void;
  /** Called with the new lead id after it saves (CRM desk opens the lead). */
  onCreated?: (leadId: string) => void;
  /** Brand / Social / HH tab: the lead belongs to that service (its name is the campaign). */
  formTrack?: 'branding' | 'social_media' | 'happening_hyderabad';
  /** Sales CRM desk passes 'crm' (desk owner list). Admin screens list every active person. */
  ownerScope?: 'admin' | 'crm';
  /** Project the list is already narrowed to: picked for them. */
  startProject?: PickedProject | null;
};

function isManagerSeat(): boolean {
  const role = String(Cookies.get('user_type') || '').toLowerCase();
  // Admin-level and leadership seats may pick an owner; others own what they add.
  return ['admin', 'super_admin', 'ceo', 'director_sales', 'director_ops'].includes(role);
}

/** Admin, leadership and marketing may add a sales-only project from the picker. */
function canAddSalesProject(): boolean {
  const role = String(Cookies.get('user_type') || '').toLowerCase();
  return ['super_admin', 'admin', 'ceo', 'director_sales', 'director_ops', 'marketing'].includes(role);
}
function digitsOnly(value: string): string {
  return value.replace(/\D/g, '').slice(0, 10);
}

function ownerDisplay(owner: AssignableOwner): string {
  const base = owner.name || owner.email || owner._id;
  return owner.usertype ? `${base} (${owner.usertype})` : base;
}

const MANUAL_SOURCE: LeadSourceOption = { key: 'manual', label: 'Manual', builtIn: true };

const AddLeadDialog: React.FC<AddLeadDialogProps> = ({ open, onClose, onCreated, formTrack, ownerScope = 'admin', startProject = null }) => {
  const serviceName = formTrack ? FORM_TRACK_LABEL[formTrack] || '' : '';
  const stageChoices = formTrack ? MARKETING_STAGE_OPTIONS : STAGE_OPTIONS;
  const queryClient = useQueryClient();
  const canAssign = isManagerSeat();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [project, setProject] = useState<PickedProject | null>(null);
  const [source, setSource] = useState<LeadSourceOption>(MANUAL_SOURCE);
  const [sourceInput, setSourceInput] = useState('Manual');
  const [partnerId, setPartnerId] = useState('');
  const [campaign, setCampaign] = useState('');
  const [stage, setStage] = useState('new_lead');
  const [temperature, setTemperature] = useState('cold');
  const [lostReason, setLostReason] = useState('');
  // Dead and Lost go together, the same as on the lead page.
  const lost = stage === 'lost';
  const pickStage = (next: string) => {
    setStage(next);
    if (next === 'lost') setTemperature('dead');
    else if (temperature === 'dead') setTemperature('cold');
    if (next !== 'lost') setLostReason('');
  };
  const [ownerId, setOwnerId] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const ownersQuery = useQuery({
    queryKey: ['assignable-lead-owners', ownerScope],
    queryFn: () => getAssignableLeadOwners(ownerScope),
    enabled: open && canAssign,
  });

  const partnersQuery = useQuery({
    queryKey: ['lead-transfer-partners'],
    queryFn: getTransferPartners,
    enabled: open,
    staleTime: 5 * 60 * 1000,
  });
  const partners: TransferPartner[] = partnersQuery.data || [];
  const selectedPartner = partners.find((p) => p._id === partnerId) || null;

  const owners: AssignableOwner[] = ownersQuery.data || [];
  const selectedOwner = owners.find((o) => o._id === ownerId) || null;

  // The project is filled in when there is only one it can be: the list's own project, the
  // person's only project, or the only project of whoever the lead is assigned to. A project
  // picked or cleared by hand is never changed.
  const mine = useMyProjects(open && !formTrack);
  const myProjects = mine.data || [];
  const [projectTouched, setProjectTouched] = useState(false);
  const ownerProjects = selectedOwner?.projects || [];
  const choices = ownerProjects.length ? ownerProjects : myProjects;
  const inChoices = (p: PickedProject | null) => Boolean(p) && (!choices.length || choices.some((c) => c._id === p!._id));
  const suggested = inChoices(startProject) ? startProject : choices.length === 1 ? choices[0] : null;
  const suggestedId = suggested?._id || '';
  useEffect(() => {
    if (open && !projectTouched) setProject(suggested);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, projectTouched, suggestedId]);
  const wrongProject = Boolean(project) && !inChoices(project);

  // The API labels partner leads "Partner · name" when no campaign is given.
  const pageSource = useMemo(() => campaign.trim() || undefined, [campaign]);

  useEffect(() => {
    if (!open) return;
    setName('');
    setEmail('');
    setPhoneNumber('');
    setProjectTouched(false);
    setSource(MANUAL_SOURCE);
    setSourceInput('Manual');
    setPartnerId('');
    setCampaign('');
    setStage('new_lead');
    setTemperature('cold');
    setLostReason('');
    setOwnerId('');
    setMessage('');
    setError('');
  }, [open]);

  const createMutation = useMutation({
    mutationFn: () =>
      addStaffLead({
        name: name.trim(),
        ...(email.trim() ? { email: email.trim() } : {}),
        phoneNumber,
        ...(formTrack ? { type: 'contact', formTrack } : { type: 'project' }),
        ...(!formTrack && project ? { projectId: project._id, projectName: project.title } : {}),
        ...(message.trim() ? { message: message.trim() } : {}),
        ...(!formTrack && pageSource ? { pageSource } : {}),
        ...(source.builtIn ? { crmSource: source.key } : { crmSource: 'other', sourceLabel: source.label }),
        ...(!formTrack && partnerId ? { channelPartnerId: partnerId } : {}),
        stage,
        temperature,
        ...(lost ? { lostReason } : {}),
        ...(canAssign && ownerId ? { ownerId } : {}),
      }),
    onSuccess: (data: { leadId?: string; duplicateCount?: number }) => {
      const dupes = Number(data?.duplicateCount || 0);
      toast.success(
        dupes
          ? `Lead added. Same phone as ${dupes} other lead${dupes === 1 ? '' : 's'}, noted on the timeline.`
          : 'Lead added',
      );
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      onClose();
      if (data?.leadId) onCreated?.(String(data.leadId));
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.message ||
        (Array.isArray(err?.response?.data?.message)
          ? err.response.data.message.join(', ')
          : null) ||
        'Could not add lead.';
      setError(typeof msg === 'string' ? msg : 'Could not add lead.');
    },
  });

  // S1: company source list (built-ins + custom). Typing a missing one offers to add it.
  const sourcesQuery = useQuery({
    queryKey: ['leads', 'sources'],
    queryFn: getLeadSources,
    enabled: open,
    staleTime: 5 * 60_000,
  });
  const sourceOptions = useMemo<LeadSourceOption[]>(() => {
    const list = sourcesQuery.data?.length
      ? sourcesQuery.data
      : CRM_SOURCE_OPTIONS.map((key) => ({ key, label: CRM_SOURCE_LABEL[key] || key, builtIn: true }));
    return list;
  }, [sourcesQuery.data]);
  const typedKey = sourceInput.trim().toLowerCase();
  const canAddTyped =
    typedKey.length >= 2 && !sourceOptions.some((o) => o.label.toLowerCase() === typedKey);
  const addSourceMutation = useMutation({
    mutationFn: (name: string) => addLeadSource(name),
    onSuccess: (data) => {
      setSource(data.source);
      setSourceInput(data.source.label);
      queryClient.invalidateQueries({ queryKey: ['leads', 'sources'] });
      toast.success(data.created ? `Source "${data.source.label}" added for everyone` : `Using "${data.source.label}"`);
    },
    onError: () => toast.error('Could not add that source.'),
  });

  const phoneOk = /^\d{10}$/.test(phoneNumber);
  // Day 36: warn when this number is already a lead. Saving still works.
  const phoneCheck = useQuery({
    queryKey: ['leads', 'phone-check', phoneNumber],
    queryFn: () => checkLeadPhone(phoneNumber),
    enabled: open && phoneOk,
    staleTime: 30_000,
  });
  const phoneHits = phoneOk ? phoneCheck.data?.matches || [] : [];
  const emailOk =
    !email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const canSubmit =
    name.trim().length >= 2 && emailOk && phoneOk && !wrongProject && (!lost || Boolean(lostReason)) && !createMutation.isPending;

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{serviceName ? `Add ${serviceName} lead` : 'Add Lead'}</DialogTitle>
      <DialogContent>
        <Box sx={{ pt: 1 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                fullWidth
                required
                size="small"
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Phone"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(digitsOnly(e.target.value))}
                fullWidth
                required
                size="small"
                helperText="10 digits"
              />
            </Grid>
            {phoneHits.length ? (
              <Grid item xs={12}>
                <Alert severity="warning" sx={{ py: 0.5 }}>
                  This number is already a lead
                  {phoneHits.length > 1 ? ` (${phoneHits.length} times)` : ''}. You can still save.
                  <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
                    {phoneHits.slice(0, 3).map((hit, i) => (
                      <li key={hit.leadId || i}>
                        {[
                          hit.projectName || 'No project',
                          hit.stage ? STAGE_LABEL[hit.stage as keyof typeof STAGE_LABEL] || hit.stage : '',
                          hit.owner === 'You' ? 'your lead' : hit.owner === 'Unassigned' ? 'unassigned' : `${hit.owner}'s lead`.replace("A teammate's", "a teammate's"),
                          hit.createdAt ? `added ${new Date(hit.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </li>
                    ))}
                  </Box>
                </Alert>
              </Grid>
            ) : null}
            <Grid item xs={12}>
              <TextField
                label="Email (optional)"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                fullWidth
                size="small"
              />
            </Grid>
            {formTrack ? null : (
            <Grid item xs={12} sm={6}>
              <ProjectPicker
                label="Project (optional)"
                value={project}
                onChange={(next) => {
                  setProjectTouched(true);
                  setProject(next);
                }}
                only={choices}
                helperText={
                  wrongProject
                    ? 'The person picked below is not on this project. Pick one of theirs.'
                    : undefined
                }
                canAdd={canAddSalesProject()}
              />
            </Grid>
            )}
            <Grid item xs={12} sm={6}>
              <Autocomplete
                size="small"
                options={sourceOptions}
                value={source}
                inputValue={sourceInput}
                onInputChange={(_e, next) => setSourceInput(next)}
                onChange={(_e, next) => next && setSource(next)}
                getOptionLabel={(option) => option.label}
                isOptionEqualToValue={(a, b) => a.label === b.label}
                disableClearable
                blurOnSelect
                noOptionsText={
                  canAddTyped ? (
                    <Button
                      size="small"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => addSourceMutation.mutate(sourceInput.trim())}
                      disabled={addSourceMutation.isPending}
                    >
                      {addSourceMutation.isPending ? 'Adding…' : `Add "${sourceInput.trim()}" as a source`}
                    </Button>
                  ) : (
                    'No source found'
                  )
                }
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="CRM source"
                    placeholder="Search or add a source"
                    helperText="Missing? Type it and add it for everyone."
                  />
                )}
              />
            </Grid>
            {formTrack ? null : (
            <Grid item xs={12} sm={6}>
              <Autocomplete
                size="small"
                options={partners}
                value={selectedPartner}
                onChange={(_e, next) => {
                  setPartnerId(next?._id || '');
                  if (next) {
                    setSource({ key: 'channel_partner', label: 'Channel partner', builtIn: true });
                    setSourceInput('Channel partner');
                  }
                }}
                getOptionLabel={partnerLabel}
                isOptionEqualToValue={(a, b) => a._id === b._id}
                loading={partnersQuery.isLoading}
                noOptionsText={
                  partnersQuery.isError ? 'Could not load partners' : 'No channel partner found'
                }
                blurOnSelect
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Partner transfer (optional)"
                    placeholder="Search channel partner"
                    helperText="The partner person who gave us this lead"
                  />
                )}
              />
            </Grid>
            )}
            <Grid item xs={12} sm={6}>
              <TextField
                label="Campaign / label"
                value={formTrack ? serviceName : campaign}
                onChange={(e) => setCampaign(e.target.value)}
                disabled={Boolean(formTrack)}
                fullWidth
                size="small"
                placeholder="Optional campaign name"
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Autocomplete
                size="small"
                options={[...stageChoices] as { value: string; label: string }[]}
                value={stageChoices.find((o) => o.value === stage) || stageChoices[0]}
                onChange={(_e, next) => pickStage(next?.value || 'new_lead')}
                getOptionLabel={(option) => stageDeskLabel(option.value, Boolean(formTrack))}
                isOptionEqualToValue={(a, b) => a.value === b.value}
                disableClearable
                blurOnSelect
                renderInput={(params) => (
                  <TextField {...params} label="Stage" placeholder="Search stage" />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Autocomplete
                size="small"
                options={[...TEMPERATURE_OPTIONS]}
                value={
                  TEMPERATURE_OPTIONS.find((o) => o.value === temperature) ||
                  TEMPERATURE_OPTIONS[2]
                }
                onChange={(_e, next) => (next?.value === 'dead' ? pickStage('lost') : setTemperature(next?.value || 'cold'))}
                disabled={lost}
                getOptionLabel={(option) => option.label}
                isOptionEqualToValue={(a, b) => a.value === b.value}
                disableClearable
                blurOnSelect
                renderInput={(params) => (
                  <TextField {...params} label="Temperature" placeholder="Search" />
                )}
              />
            </Grid>
            {lost && (
              <Grid item xs={12} sm={6}>
                <Autocomplete
                  size="small"
                  options={[...LOST_REASON_OPTIONS] as { value: string; label: string }[]}
                  value={LOST_REASON_OPTIONS.find((o) => o.value === lostReason) || null}
                  onChange={(_e, next) => setLostReason(next?.value || '')}
                  getOptionLabel={(option) => option.label}
                  isOptionEqualToValue={(a, b) => a.value === b.value}
                  blurOnSelect
                  renderInput={(params) => (
                    <TextField {...params} label="Lost reason" placeholder="Choose a reason" required />
                  )}
                />
              </Grid>
            )}
            {canAssign && (
              <Grid item xs={12}>
                <Autocomplete
                  size="small"
                  options={owners}
                  value={selectedOwner}
                  onChange={(_e, next) => setOwnerId(next?._id || '')}
                  getOptionLabel={ownerDisplay}
                  isOptionEqualToValue={(a, b) => a._id === b._id}
                  loading={ownersQuery.isLoading}
                  blurOnSelect
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Assign to"
                      placeholder="Search person"
                    />
                  )}
                />
              </Grid>
            )}
            <Grid item xs={12}>
              <TextField
                label="Notes / first comment"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                fullWidth
                size="small"
                multiline
                minRows={2}
              />
            </Grid>
          </Grid>
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={createMutation.isPending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => createMutation.mutate()}
          disabled={!canSubmit}
        >
          {createMutation.isPending ? 'Saving…' : 'Add Lead'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AddLeadDialog;
