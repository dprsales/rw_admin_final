import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Autocomplete,
  Drawer, Box, Typography, Button, Chip, Divider, Stack, Link, IconButton,
  FormControl, InputLabel, Select, MenuItem, TextField, Alert, Grid, CircularProgress,
  Dialog, DialogTitle, DialogContent, DialogActions, Tooltip, Tab, Tabs,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import HandToSalesDialog from './HandToSalesDialog';
import PhoneInTalkOutlinedIcon from '@mui/icons-material/PhoneInTalkOutlined';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import SendOutlinedIcon from '@mui/icons-material/SendOutlined';
import NotesOutlinedIcon from '@mui/icons-material/NotesOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import CheckIcon from '@mui/icons-material/Check';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import Cookies from 'js-cookie';
import { deskLabel } from '../../utils/deskTag';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { linkHost } from '../../Components/Inputs/linkText';
import ConfirmDialog from '../../Components/ConfirmDialog';
import {
  CALL_STATUS_LABEL,
  CRM_SOURCE_LABEL,
  FORM_TRACK_LABEL,
  INTENT_LABEL,
  callAgentLabel,
  isCallableLead,
  isCoachingLead,
  isLeadCallInFlight,
  leadCallStatusLabel,
  KrisahStatusChip,
  Lead,
  leadSourceLabel,
  enquiryForLabel,
  LOST_REASON_OPTIONS,
  NEXT_ACTION_OPTIONS,
  SERVICE_LABEL,
  STAGE_LABEL,
  STAGE_OPTIONS,
  MARKETING_STAGE_OPTIONS,
  isMarketingLead,
  TEMPERATURE_OPTIONS,
  stageDeskLabel,
} from './Leads';
import { leadFormAnswers, leadVisitorMessage } from '../../utils/leadAnswers';
import BriefDetails from '../ServiceBriefs/BriefDetails';
import { LeadBriefEditor, hasFormDetails, hasLeadBrief, leadBriefDocs } from '../ServiceBriefs/leadBrief';
import { printBrief } from '../ServiceBriefs/printBrief';
import {
  addLeadNote,
  assignLeadOwner,
  deleteLeadNote,
  getAssignableLeadOwners,
  getLeadActivities,
  getLeadFiles,
  getWhatsappTemplates,
  sendLeadWhatsapp,
  updateLead,
  updateLeadNote,
  uploadLeadDocument,
  addLeadLink,
  uploadLeadFile,
  type AssignableOwner,
  type LeadFileRow,
} from '../../api/services';
import { tokens } from '../../Theme/tokens';
import { useCanWrite } from '../../utils/menuWrite';
import { canOpenRoute, menuAccessFromCookie } from '../../utils/roles';
import LeadProjections from '../Projections/LeadProjections';
import ProjectPicker, { type PickedProject } from '../../Components/Inputs/ProjectPicker';
import LeadEmail, { realEmail } from '../../Components/Inputs/LeadEmail';
import { currentCrmSeat } from '../../crm/crmAccess';
import DateField from '../../Components/Inputs/DateField';

/** Admin, leadership and marketing may add a sales-only project from the picker. */
function canAddSalesProject(): boolean {
  const role = String(Cookies.get('user_type') || '').toLowerCase();
  return ['super_admin', 'admin', 'ceo', 'director_sales', 'director_ops', 'marketing'].includes(role);
}


function isManagerSeat(): boolean {
  const role = String(Cookies.get('user_type') || '').toLowerCase();
  return role === 'admin' || role === 'super_admin';
}

/** Manual desk send on. Picker only lists campaigns marked ready (env name set). */
const WHATSAPP_MANUAL_SEND_READY = true;

type WhatsappTemplateOption = {
  key: string;
  label: string;
  campaignName: string;
  ready: boolean;
};

export type LeadModalTab = 'form' | 'followup' | 'projection';

interface LeadModalProps {
  open: boolean;
  handleClose: () => void;
  lead: Lead;
  onStartCall?: () => void;
  callBusy?: boolean;
  callError?: string;
  callInfo?: string;
  /** Brand / Social / HH leads have two tabs; which one opens first. */
  initialTab?: LeadModalTab;
  /** Branding and Marketing Coaching tab: show the Form details tab for coaching leads too. */
  showFormTab?: boolean;
  /** Branding and Marketing (Sales Mandate, Contact): show Hand to sales. */
  allowHandToSales?: boolean;
}

type LeadNoteActivity = {
  _id: string;
  type: string;
  note?: string;
  createdAt?: string;
  authorName?: string;
  authorEmail?: string;
  createdBy?: { name?: string; email?: string } | string | null;
  desk?: string;
  deskTab?: string;
  /** Day 38: false when this viewer did not write the note (admin can change any). */
  canEdit?: boolean;
};

function currentUserLabel(): string {
  return (Cookies.get('user_name') || Cookies.get('user_type') || 'Team').trim();
}

function looksLikeId(value: string): boolean {
  if (!value) return true;
  if (/^[a-f0-9]{24}$/i.test(value)) return true;
  // Binary ObjectId mis-decoded as text (e.g. "NVJXDhInXEMR")
  if (value.length <= 16 && !/\s/.test(value) && /[A-Z]/.test(value) && /[a-z]/.test(value)) {
    return !/[aeiou]{2}/i.test(value) && value.length >= 8;
  }
  return false;
}

function looksLikeHumanName(value: string): boolean {
  const s = String(value || '').trim();
  if (!s || s.length > 120) return false;
  const letters = (s.match(/[A-Za-z\u00C0-\u024F]/g) || []).length;
  if (letters < 2) return false;
  const significant = s.replace(/[\s.'-]/g, '');
  return letters >= Math.ceil(significant.length * 0.6);
}

function nameFromEmail(email?: string): string {
  const mail = String(email || '').trim();
  if (!mail.includes('@')) return '';
  const local = mail.split('@')[0].trim();
  if (!local) return '';
  return local.replace(/[._]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatNoteWhen(iso?: string): { date: string; time: string; full: string } {
  if (!iso) return { date: '-', time: '', full: '-' };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: '-', time: '', full: '-' };
  return {
    date: d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
    time: d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
    full: d.toLocaleString(),
  };
}

function authorLabel(item: LeadNoteActivity): string {
  const rawName = item.authorName?.trim() || '';
  if (rawName && !looksLikeId(rawName) && looksLikeHumanName(rawName)) return rawName;

  const fromEmail = nameFromEmail(item.authorEmail);
  if (fromEmail) return fromEmail;

  const createdBy = item.createdBy;
  if (createdBy && typeof createdBy === 'object') {
    const fromUser = createdBy.name?.trim() || '';
    if (fromUser && !looksLikeId(fromUser) && looksLikeHumanName(fromUser)) return fromUser;
    const fromUserEmail = nameFromEmail(createdBy.email);
    if (fromUserEmail) return fromUserEmail;
  }

  return 'Team';
}


type LeadActivityRow = {
  _id: string;
  type: 'note' | 'stage_change' | string;
  note?: string;
  fromStage?: string;
  toStage?: string;
  createdAt?: string;
  authorName?: string;
  authorEmail?: string;
  createdBy?: { name?: string; email?: string } | string | null;
};

/** Convert ISO / Date string to datetime-local value (local wall clock). */
function toLocalInput(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const FieldRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: 1.5, py: 0.85, alignItems: 'start' }}>
    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, letterSpacing: 0.02, pt: 0.2 }}>
      {label}
    </Typography>
    <Typography variant="body2" sx={{ color: 'text.primary', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
      {children || '-'}
    </Typography>
  </Box>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <Box sx={{ mb: 3 }}>
    <Typography
      variant="overline"
      sx={{ display: 'block', color: 'text.secondary', fontWeight: 700, letterSpacing: 0.08, mb: 1 }}
    >
      {title}
    </Typography>
    <Box
      sx={{
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 2,
        px: 2,
        py: 0.5,
        bgcolor: tokens.panelAlt,
      }}
    >
      {children}
    </Box>
  </Box>
);

const LeadModal: React.FC<LeadModalProps> = ({
  open,
  handleClose,
  lead,
  onStartCall,
  callBusy = false,
  callError = '',
  callInfo = '',
  initialTab = 'form',
  showFormTab = false,
  allowHandToSales = false,
}) => {
  const [handOpen, setHandOpen] = useState(false);
  const hasBrief = hasLeadBrief(lead);
  const hasForm = hasBrief || (showFormTab && hasFormDetails(lead));
  const [tab, setTab] = useState<LeadModalTab>(initialTab);
  const [briefIndex, setBriefIndex] = useState(0);
  const [briefEditing, setBriefEditing] = useState(false);
  const canProjections = canOpenRoute(Cookies.get('user_type'), '/projections', menuAccessFromCookie(Cookies.get('menu_access')));
  const showProjections = canProjections && tab === 'projection';
  const showForm = hasForm && tab === 'form';
  const showFollowUp = !showForm && !showProjections;
  const hasTabs = hasForm || canProjections;
  const briefs = useMemo(() => leadBriefDocs(lead), [lead]);
  const shownBrief = briefs[briefIndex] || briefs[0];

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setBriefIndex(0);
    setBriefEditing(false);
  }, [open, lead._id, initialTab]);

  const queryClient = useQueryClient();
  const marketingLead = isMarketingLead(lead);
  const stageChoices = marketingLead ? MARKETING_STAGE_OPTIONS : STAGE_OPTIONS;
  const canWrite = useCanWrite() && !lead.viewOnly;
  const [waOpen, setWaOpen] = useState(false);
  const [waTemplates, setWaTemplates] = useState<WhatsappTemplateOption[]>([]);
  const [waConfigured, setWaConfigured] = useState(false);
  const [waCampaign, setWaCampaign] = useState('');
  const [waLoading, setWaLoading] = useState(false);
  const [waSending, setWaSending] = useState(false);
  const [waError, setWaError] = useState('');
  const [waInfo, setWaInfo] = useState('');

  const coachingCall = isCoachingLead(lead);
  const canOutperoCall = isCallableLead(lead);
  const canSendWhatsapp = canOutperoCall && Boolean(String(lead.phoneNumber || '').trim());
  const callInFlight = callBusy || isLeadCallInFlight(lead);
  const showCallStatus =
    Boolean(lead.lastCallStatus) &&
    (isLeadCallInFlight(lead) ||
      (lead.lastCallStatus !== 'queued' && lead.lastCallStatus !== 'in_progress'));

  const formRows = useMemo(() => leadFormAnswers(lead), [lead]);

  const visitorNote = leadVisitorMessage(lead);

  const trackLabel = lead.formTrack
    ? (FORM_TRACK_LABEL[lead.formTrack] || lead.formTrack)
    : null;

  const [stage, setStage] = useState(lead.stage || 'new_lead');
  const [temperature, setTemperature] = useState(lead.temperature || 'cold');
  const [lostReason, setLostReason] = useState(lead.lostReason || '');
  const [nextAction, setNextAction] = useState(lead.nextAction || '');
  const [nextFollowUpAt, setNextFollowUpAt] = useState(toLocalInput(lead.nextFollowUpAt));
  const leadProject: PickedProject | null = lead.projectId
    ? { _id: String(lead.projectId), title: lead.projectName || 'Project' }
    : null;
  const [project, setProject] = useState<PickedProject | null>(leadProject);
  const [error, setError] = useState('');
  const canAssign = isManagerSeat();
  const [ownerId, setOwnerId] = useState(lead.ownerId ? String(lead.ownerId) : '');
  const [assignError, setAssignError] = useState('');

  useEffect(() => {
    if (!open) return;
    setStage(lead.stage || 'new_lead');
    setTemperature(lead.temperature || 'cold');
    setProject(lead.projectId ? { _id: String(lead.projectId), title: lead.projectName || 'Project' } : null);
    setLostReason(lead.lostReason || '');
    setNextAction(lead.nextAction || '');
    setNextFollowUpAt(toLocalInput(lead.nextFollowUpAt));
    setError('');
    // Only when a saved value changes: a list refresh must not wipe what is being typed.
  }, [open, lead._id, lead.stage, lead.temperature, lead.projectId, lead.projectName, lead.lostReason, lead.nextAction, lead.nextFollowUpAt]);

  useEffect(() => {
    if (!open) return;
    setOwnerId(lead.ownerId ? String(lead.ownerId) : '');
    setAssignError('');
  }, [open, lead._id, lead.ownerId]);

  /** The API made this person the owner: show it here and in the list. */
  const takeOwner = (saved: object) => {
    const mine = (saved as { autoAssigned?: { ownerId: string } } | null)?.autoAssigned;
    if (!mine) return;
    setOwnerId(mine.ownerId);
    queryClient.invalidateQueries({ queryKey: ['leads'] });
    queryClient.invalidateQueries({ queryKey: ['lead-activities', lead._id] });
  };

  const ownersQuery = useQuery({
    queryKey: ['assignable-lead-owners', 'admin'],
    queryFn: () => getAssignableLeadOwners('admin'),
    enabled: open && canAssign,
  });
  const owners: AssignableOwner[] = ownersQuery.data || [];
  const ownerLabel = (id: string) => {
    const row = owners.find((o) => o._id === id);
    if (!row) return id || 'Unassigned';
    return row.name || row.email || id;
  };

  const assignMutation = useMutation({
    mutationFn: (nextOwnerId: string | null) => assignLeadOwner(lead._id, nextOwnerId),
    onSuccess: (_data, nextOwnerId) => {
      setOwnerId(nextOwnerId || '');
      setAssignError('');
      toast.success(nextOwnerId ? 'Lead assigned' : 'Owner cleared');
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['lead-activities', lead._id] });
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.message ||
        (Array.isArray(err?.response?.data?.message)
          ? err.response.data.message.join(', ')
          : null) ||
        'Could not assign owner.';
      setAssignError(typeof msg === 'string' ? msg : 'Could not assign owner.');
    },
  });

  const activitiesQuery = useQuery({
    queryKey: ['lead-activities', lead._id],
    queryFn: () => getLeadActivities(lead._id),
    enabled: open && Boolean(lead._id),
  });

  const filesQuery = useQuery({
    queryKey: ['lead-files', lead._id],
    queryFn: () => getLeadFiles(lead._id),
    enabled: open && Boolean(lead._id),
  });
  const files: LeadFileRow[] = filesQuery.data?.files || [];
  const brochureFiles = files.filter((row) => row.kind !== 'generated' && !row.slug);
  const reportFiles = files.filter((row) => row.kind === 'generated' || Boolean(row.slug));
  const [fileBusyId, setFileBusyId] = useState<string | null>(null);
  const [fileError, setFileError] = useState('');
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');

  const onPickReport = async (picked: File | null) => {
    if (!picked || !lead._id) return;
    setFileError('');
    setFileBusyId('report');
    try {
      takeOwner(await uploadLeadDocument(String(lead._id), picked, {
        slug: 'brand-audit-and-strategy',
        projectOrBuilder: String(lead.projectName || lead.company || lead.name || '').trim(),
      }));
      toast.success('Brand Audit and Strategy saved on this lead');
      queryClient.invalidateQueries({ queryKey: ['lead-files', lead._id] });
      queryClient.invalidateQueries({ queryKey: ['lead-activities', lead._id] });
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        (Array.isArray(err?.response?.data?.message)
          ? err.response.data.message.join(', ')
          : null) ||
        'Could not save the report.';
      setFileError(typeof msg === 'string' ? msg : 'Could not save the report.');
    } finally {
      setFileBusyId(null);
    }
  };

  const onPickBrochure = async (picked: File | null) => {
    if (!picked || !lead._id) return;
    setFileError('');
    setFileBusyId('upload');
    try {
      takeOwner(await uploadLeadFile(String(lead._id), picked));
      toast.success('Brochure saved on this lead');
      queryClient.invalidateQueries({ queryKey: ['lead-files', lead._id] });
      queryClient.invalidateQueries({ queryKey: ['lead-activities', lead._id] });
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        (Array.isArray(err?.response?.data?.message)
          ? err.response.data.message.join(', ')
          : null) ||
        'Could not upload the brochure.';
      setFileError(typeof msg === 'string' ? msg : 'Could not upload the brochure.');
    } finally {
      setFileBusyId(null);
    }
  };

  const closeLink = () => {
    setLinkOpen(false);
    setLinkUrl('');
    setLinkTitle('');
  };

  const onAddLink = async () => {
    if (!linkUrl.trim() || !lead._id || fileBusyId) return;
    setFileError('');
    setFileBusyId('link');
    try {
      takeOwner(await addLeadLink(String(lead._id), { url: linkUrl.trim(), title: linkTitle.trim() || undefined }));
      toast.success('Link saved on this lead');
      closeLink();
      queryClient.invalidateQueries({ queryKey: ['lead-files', lead._id] });
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setFileError((Array.isArray(msg) ? msg.join(', ') : msg) || 'Could not add the link.');
    } finally {
      setFileBusyId(null);
    }
  };

  const activities: LeadActivityRow[] = activitiesQuery.data?.activities || [];
  const stageChanges = activities.filter((row) => row.type === 'stage_change');

  const saveMutation = useMutation({
    mutationFn: () => {
      const followUpIso = nextFollowUpAt
        ? new Date(nextFollowUpAt).toISOString()
        : undefined;
      return updateLead(lead._id, {
        stage,
        temperature,
        ...(stage === 'lost' ? { lostReason, status: 'lost' } : {}),
        ...(stage === 'won_booked' ? { status: 'won' } : {}),
        ...(stage === 'nurture' ? { status: 'nurture' } : {}),
        ...(nextAction ? { nextAction } : {}),
        ...(followUpIso ? { nextFollowUpAt: followUpIso } : {}),
        ...(project && project._id !== String(lead.projectId || '') ? { projectId: project._id } : {}),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['lead-activities', lead._id] });
      handleClose();
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.message ||
        (Array.isArray(err?.response?.data?.message)
          ? err.response.data.message.join(', ')
          : null) ||
        'Could not save CRM fields.';
      setError(typeof msg === 'string' ? msg : 'Could not save CRM fields.');
    },
  });

  const dirty =
    stage !== (lead.stage || 'new_lead') ||
    temperature !== (lead.temperature || 'cold') ||
    (stage === 'lost' && lostReason !== (lead.lostReason || '')) ||
    nextAction !== (lead.nextAction || '') ||
    nextFollowUpAt !== toLocalInput(lead.nextFollowUpAt) ||
    (project !== null && project._id !== String(lead.projectId || ''));

  const canSave = dirty && (stage !== 'lost' || Boolean(lostReason));

  const [notes, setNotes] = useState<LeadNoteActivity[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState('');
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [noteBusyId, setNoteBusyId] = useState<string | null>(null);
  const [deleteNoteId, setDeleteNoteId] = useState<string | null>(null);

  const normalizeNote = (a: LeadNoteActivity): LeadNoteActivity => ({
    ...a,
    _id: String(a._id),
    type: 'note',
    note: String(a.note || ''),
    authorName: a.authorName ? String(a.authorName) : a.authorName,
    authorEmail: a.authorEmail ? String(a.authorEmail) : a.authorEmail,
  });

  const loadNotes = useCallback(async (opts?: { quiet?: boolean }) => {
    if (!lead?._id) return;
    if (!opts?.quiet) setNotesLoading(true);
    setNotesError('');
    try {
      const data = await getLeadActivities(String(lead._id));
      const rows = (data?.activities || data || []) as LeadNoteActivity[];
      const list = (Array.isArray(rows) ? rows : [])
        .filter((a) => a && String(a.note || '').trim() && (a.type === 'note' || !a.type))
        .map(normalizeNote);
      setNotes(list);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Could not load notes. Try again.';
      setNotesError(Array.isArray(msg) ? msg.join(', ') : String(msg));
      if (!opts?.quiet) setNotes([]);
    } finally {
      if (!opts?.quiet) setNotesLoading(false);
    }
  }, [lead?._id]);

  const openWhatsappDialog = async () => {
    setWaOpen(true);
    setWaError('');
    setWaInfo('');
    setWaLoading(true);
    try {
      const data = await getWhatsappTemplates();
      const list = (data?.templates || []).filter((t) => t.ready);
      setWaConfigured(Boolean(data?.configured));
      setWaTemplates(list);
      setWaCampaign((prev) => {
        if (prev && list.some((t) => t.key === prev)) return prev;
        return list[0]?.key || '';
      });
      if (!data?.configured) {
        setWaError('WhatsApp API key is not configured on the server yet.');
      } else if (!list.length) {
        setWaError(
          'No approved desk templates are ready yet. After Meta approves and you create a Live API campaign, add that key to AISENSY_DESK_KEYS.',
        );
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Could not load WhatsApp templates.';
      setWaError(Array.isArray(msg) ? msg.join(', ') : String(msg));
      setWaTemplates([]);
    } finally {
      setWaLoading(false);
    }
  };

  const handleSendWhatsapp = async () => {
    const leadId = String(lead?._id || '');
    if (!leadId || !waCampaign || waSending) return;
    setWaSending(true);
    setWaError('');
    setWaInfo('');
    try {
      const result = await sendLeadWhatsapp(leadId, waCampaign);
      takeOwner(result);
      const message = result?.message || 'WhatsApp sent.';
      setWaInfo(message);
      toast.success(message);
      setWaOpen(false);
      if (result?.activity) {
        setNotes((prev) => [normalizeNote(result.activity as LeadNoteActivity), ...prev]);
      } else {
        void loadNotes({ quiet: true });
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Could not send WhatsApp. Try again.';
      const message = Array.isArray(msg) ? msg.join(', ') : String(msg);
      setWaError(message);
      toast.error(message);
    } finally {
      setWaSending(false);
    }
  };

  useEffect(() => {
    if (!open) {
      setWaOpen(false);
      setWaError('');
      setWaInfo('');
    }
  }, [open]);

  useEffect(() => {
    if (!open || !lead?._id) return;
    setDraft('');
    setSaveError('');
    setEditingId(null);
    setEditDraft('');
    setNoteBusyId(null);
    setDeleteNoteId(null);
    setNotes([]);
    void loadNotes();
  }, [open, lead?._id, loadNotes]);

  // After Outpero webhook lands, lead row gains status/summary; refresh notes quietly.
  useEffect(() => {
    if (!open || !lead?._id) return;
    if (!lead.lastCallStatus && !lead.lastCallSummary) return;
    void loadNotes({ quiet: true });
  }, [open, lead?._id, lead?.lastCallStatus, lead?.lastCallSummary, lead?.lastCallAt, loadNotes]);

  const handleSaveNote = async () => {
    const text = draft.trim();
    if (!text || !lead?._id || saving) return;
    setSaving(true);
    setSaveError('');
    setNotesError('');

    const tempId = `temp-${Date.now()}`;
    const me = currentUserLabel();
    const optimistic: LeadNoteActivity = {
      _id: tempId,
      type: 'note',
      note: text,
      createdAt: new Date().toISOString(),
      authorName: me,
      createdBy: { name: me },
    };
    setNotes((prev) => [optimistic, ...prev]);
    setDraft('');

    try {
      const data = await addLeadNote(String(lead._id), text);
      takeOwner(data);
      const saved = data?.activity as LeadNoteActivity | undefined;
      if (!saved?._id || !String(saved.note || text).trim()) {
        throw new Error('Note save did not return a saved note');
      }
      const normalized = normalizeNote({ ...saved, note: saved.note || text, authorName: saved.authorName || me });
      setNotes((prev) => [normalized, ...prev.filter((n) => n._id !== tempId && n._id !== normalized._id)]);
      queryClient.invalidateQueries({ queryKey: ['leads', 'notes'] });
      toast.success('Note saved');
    } catch (err: any) {
      setNotes((prev) => prev.filter((n) => n._id !== tempId));
      setDraft(text);
      const msg = err?.response?.data?.message || err?.message || 'Could not save the note. Try again.';
      const message = Array.isArray(msg) ? msg.join(', ') : String(msg);
      setSaveError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const onNoteKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      void handleSaveNote();
    }
  };

  const startEditNote = (item: LeadNoteActivity) => {
    if (item._id.startsWith('temp-') || noteBusyId) return;
    setEditingId(item._id);
    setEditDraft(item.note || '');
    setSaveError('');
  };

  const cancelEditNote = () => {
    setEditingId(null);
    setEditDraft('');
  };

  const handleUpdateNote = async (noteId: string) => {
    const text = editDraft.trim();
    const leadId = String(lead?._id || '');
    const id = String(noteId || '');
    if (!text || !leadId || !id || noteBusyId) return;
    const previous = notes.find((n) => n._id === id)?.note;
    setNoteBusyId(id);
    setSaveError('');
    setNotes((prev) => prev.map((n) => (n._id === id ? { ...n, note: text } : n)));
    try {
      const data = await updateLeadNote(leadId, id, text);
      const saved = data?.activity as LeadNoteActivity | undefined;
      if (saved) {
        setNotes((prev) =>
          prev.map((n) =>
            n._id === id
              ? {
                  ...n,
                  ...saved,
                  _id: String(saved._id || id),
                  note: String(saved.note || text),
                }
              : n,
          ),
        );
      }
      setEditingId(null);
      setEditDraft('');
      queryClient.invalidateQueries({ queryKey: ['leads', 'notes'] });
      toast.success('Note updated');
    } catch (err: any) {
      setNotes((prev) => prev.map((n) => (n._id === id ? { ...n, note: previous } : n)));
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Could not update the note. Try again.';
      const message = Array.isArray(msg) ? msg.join(', ') : String(msg);
      setSaveError(message);
      toast.error(message);
    } finally {
      setNoteBusyId(null);
    }
  };

  const handleDeleteNote = (noteId: string) => {
    const id = String(noteId || '');
    if (!lead?._id || !id || noteBusyId || id.startsWith('temp-')) return;
    setDeleteNoteId(id);
  };

  const confirmDeleteNote = async () => {
    const leadId = String(lead?._id || '');
    const id = deleteNoteId;
    if (!leadId || !id) return;
    setDeleteNoteId(null);
    const previous = notes;
    setNoteBusyId(id);
    setSaveError('');
    if (editingId === id) cancelEditNote();
    setNotes((prev) => prev.filter((n) => n._id !== id));
    try {
      await deleteLeadNote(leadId, id);
      queryClient.invalidateQueries({ queryKey: ['leads', 'notes'] });
      toast.success('Note deleted');
    } catch (err: any) {
      setNotes(previous);
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Could not delete the note. Try again.';
      const message = Array.isArray(msg) ? msg.join(', ') : String(msg);
      setSaveError(message);
      toast.error(message);
    } finally {
      setNoteBusyId(null);
    }
  };


  const activityLabel = (row: LeadActivityRow) => {
    if (row.type === 'stage_change') {
      const from = STAGE_LABEL[row.fromStage || ''] || row.fromStage || '-';
      const to = STAGE_LABEL[row.toStage || ''] || row.toStage || '-';
      return `Stage: ${from} → ${to}`;
    }
    return 'Note';
  };

  return (
    <>
    <Drawer
      anchor="right"
      open={open}
      onClose={handleClose}
      // Admin AppBar sits at drawer+1; keep this lead panel above the top bar.
      sx={{ zIndex: (theme) => theme.zIndex.modal }}
      PaperProps={{
        sx: {
          width: { xs: '100%', sm: 520, md: 600 },
          maxWidth: '100vw',
        },
      }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <Box
          sx={{
            px: 3,
            pt: 2.5,
            pb: hasTabs ? 0 : 2,
            borderBottom: '1px solid',
            borderColor: 'divider',
            position: 'sticky',
            top: 0,
            bgcolor: 'background.paper',
            zIndex: 1,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
            <Box sx={{ minWidth: 0 }}>
              <Typography id="lead-modal-title" variant="h6" sx={{ fontWeight: 700, lineHeight: 1.25 }}>
                {lead.name}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {[realEmail(lead.email), lead.phoneNumber].filter(Boolean).join(' · ')}
              </Typography>
              {lead.viewOnly ? (
                <Typography variant="body2" sx={{ mt: 0.5, fontWeight: 600 }}>
                  {lead.ownerName || 'A teammate'} has this lead. You can see it, but not change it.
                </Typography>
              ) : null}
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
              {allowHandToSales && canWrite && !marketingLead ? (
                <Button size="small" variant="contained" onClick={() => setHandOpen(true)}>
                  Hand to sales
                </Button>
              ) : null}
              <IconButton aria-label="Close lead details" onClick={handleClose} size="small">
                <CloseIcon fontSize="small" />
              </IconButton>
            </Box>
          </Box>

          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 1.75 }}>
            <Chip size="small" label={enquiryForLabel(lead)} sx={{ fontWeight: 600 }} />
            {hasForm ? <Chip size="small" variant="outlined" label={stageDeskLabel(lead.stage, marketingLead)} /> : null}
            {hasBrief ? null : <Chip size="small" variant="outlined" label={leadSourceLabel(lead)} />}
            {lead.handedToSalesAt ? (
              <Chip
                size="small"
                color="success"
                variant="outlined"
                label={`With sales${lead.handedToSalesName ? `: ${lead.handedToSalesName}` : ''}`}
              />
            ) : null}
            {lead.intent && (
              <Chip size="small" variant="outlined" label={INTENT_LABEL[lead.intent] || lead.intent} />
            )}
            {lead.recommendedService && (
              <Chip
                size="small"
                color="primary"
                variant="outlined"
                label={SERVICE_LABEL[lead.recommendedService] || lead.recommendedService}
              />
            )}
            {hasBrief ? null : <KrisahStatusChip lead={lead} />}
            {showCallStatus && (
              <Chip
                size="small"
                color={
                  lead.lastCallStatus === 'completed'
                    ? 'success'
                    : lead.lastCallStatus === 'failed'
                      ? 'error'
                      : 'default'
                }
                variant="outlined"
                label={`Call: ${leadCallStatusLabel(lead)}`}
              />
            )}
          </Stack>

          {canWrite && (canOutperoCall || canSendWhatsapp) && (
            <Box sx={{ mt: 1.75, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
              {canOutperoCall && onStartCall && (
                <Button
                  variant="contained"
                  size="small"
                  disableElevation
                  startIcon={
                    callBusy
                      ? <CircularProgress size={14} color="inherit" />
                      : <PhoneInTalkOutlinedIcon sx={{ fontSize: 16 }} />
                  }
                  onClick={onStartCall}
                  disabled={callInFlight}
                  sx={{ textTransform: 'none', fontWeight: 600 }}
                >
                  {callBusy
                    ? 'Starting call…'
                    : callInFlight
                      ? 'Call in progress'
                      : callAgentLabel(lead)}
                </Button>
              )}
              {canSendWhatsapp && (
                <Tooltip
                  title={
                    WHATSAPP_MANUAL_SEND_READY
                      ? 'Send an approved WhatsApp template (desk quick send)'
                      : 'Waiting for Meta to approve WhatsApp templates'
                  }
                >
                  <span>
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<WhatsAppIcon sx={{ fontSize: 16 }} />}
                      onClick={() => void openWhatsappDialog()}
                      disabled={!WHATSAPP_MANUAL_SEND_READY}
                      sx={{
                        textTransform: 'none',
                        fontWeight: 600,
                        borderColor: tokens.success,
                        color: tokens.success,
                        '&:hover': { borderColor: tokens.success, bgcolor: tokens.successSoft },
                        '&.Mui-disabled': {
                          borderColor: tokens.successSoft,
                          color: tokens.textMuted,
                        },
                      }}
                    >
                      Send WhatsApp
                    </Button>
                  </span>
                </Tooltip>
              )}
              {canOutperoCall && onStartCall && (
                <Typography variant="caption" color="text.secondary">
                  {coachingCall
                    ? 'Outpero dials this coaching enquiry. Results come back after the call.'
                    : 'Outpero dials this consulting enquiry. Results come back after the call.'}
              </Typography>
              )}
            </Box>
          )}
          {(callError || callInfo || waInfo || (waError && !waOpen)) && (
            <Box sx={{ mt: 1 }}>
              {callError && (
                <Alert severity="error" sx={{ py: 0 }}>{callError}</Alert>
              )}
              {callInfo && !callError && (
                <Alert severity="success" sx={{ py: 0 }}>{callInfo}</Alert>
              )}
              {waError && !waOpen && (
                <Alert severity="error" sx={{ py: 0, mt: callError || callInfo ? 1 : 0 }}>{waError}</Alert>
              )}
              {waInfo && !waError && (
                <Alert severity="success" sx={{ py: 0, mt: callError || callInfo ? 1 : 0 }}>{waInfo}</Alert>
            )}
          </Box>
        )}
          {hasTabs ? (
            <Tabs
              value={showProjections ? 'projection' : showForm ? 'form' : 'followup'}
              onChange={(_event, next: LeadModalTab) => setTab(next)}
              aria-label="Lead details"
              sx={{ mt: 1, minHeight: 44, '& .MuiTab-root': { minHeight: 44, px: 0, mr: 3, minWidth: 0, textTransform: 'none', fontWeight: 600 } }}
            >
              {hasForm ? <Tab value="form" label="Form details" id="lead-tab-form" aria-controls="lead-panel-form" /> : null}
              <Tab value="followup" label={hasForm ? 'Follow-up' : 'Lead details'} id="lead-tab-followup" aria-controls="lead-panel-followup" />
              {canProjections ? (
                <Tab value="projection" label="Projection" id="lead-tab-projection" aria-controls="lead-panel-projection" />
              ) : null}
            </Tabs>
          ) : null}
        </Box>

        {hasForm && shownBrief ? (
          <Box
            role="tabpanel"
            id="lead-panel-form"
            aria-labelledby="lead-tab-form"
            sx={{ px: 3, py: 2.5, overflowY: 'auto', flex: 1, display: showForm ? 'block' : 'none' }}
          >
            {briefs.length > 1 ? (
              <TextField
                select
                fullWidth
                size="small"
                label={`Sent ${briefs.length} forms`}
                value={briefIndex}
                onChange={(event) => setBriefIndex(Number(event.target.value))}
                sx={{ mb: 2.5 }}
              >
                {briefs.map((brief, index) => (
                  <MenuItem key={index} value={index}>
                    {index === 0 ? 'Latest' : 'Earlier'}
                    {brief.submittedAt ? `, ${new Date(brief.submittedAt).toLocaleString()}` : ''}
                  </MenuItem>
                ))}
              </TextField>
            ) : (
              <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
                Submitted {new Date(shownBrief.submittedAt || lead.createdAt || '').toLocaleString()}
              </Typography>
            )}
            <BriefDetails doc={shownBrief.doc} />
          </Box>
        ) : null}

        {showProjections ? (
          <Box
            role="tabpanel"
            id="lead-panel-projection"
            aria-labelledby="lead-tab-projection"
            sx={{ px: 3, py: 2.5, overflowY: 'auto', flex: 1 }}
          >
            <LeadProjections lead={lead} />
          </Box>
        ) : null}

        <Box
          {...(hasTabs ? { role: 'tabpanel', id: 'lead-panel-followup', 'aria-labelledby': 'lead-tab-followup' } : {})}
          sx={{ px: 3, py: 2.5, overflowY: 'auto', flex: 1, display: showFollowUp ? 'block' : 'none' }}
        >
          <Section title="CRM">
            <Box sx={{ py: 1.5 }}>
              <Grid container spacing={2}>
                {canWrite && canAssign && (
                  <Grid item xs={12}>
                    <Autocomplete
                      size="small"
                      options={owners}
                      value={owners.find((o) => o._id === ownerId) || null}
                      loading={ownersQuery.isLoading}
                      disabled={assignMutation.isPending || ownersQuery.isLoading}
                      onChange={(_e, next) => {
                        const nextId = next?._id || null;
                        assignMutation.mutate(nextId);
                      }}
                      getOptionLabel={(owner) =>
                        (owner.name || owner.email || owner._id) +
                        (owner.usertype ? ` (${owner.usertype})` : '')
                      }
                      isOptionEqualToValue={(a, b) => a._id === b._id}
                      blurOnSelect
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          label="Assign to"
                          placeholder="Search person"
                          helperText={
                            ownerId && !owners.some((o) => o._id === ownerId)
                              ? `Current: ${ownerLabel(ownerId)}`
                              : undefined
                          }
                        />
                      )}
                    />
                    {assignError && (
                      <Alert severity="error" sx={{ mt: 1, py: 0 }}>
                        {assignError}
                      </Alert>
                    )}
                  </Grid>
                )}
                {!canAssign && lead.ownerId && (
                  <Grid item xs={12}>
                    <Typography variant="body2" color="text.secondary">
                      Assigned to: {lead.ownerName || 'a teammate'}
                    </Typography>
                  </Grid>
                )}
                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth size="small" disabled={!canWrite}>
                    <InputLabel id="lead-stage-label">Stage</InputLabel>
                    <Select
                      labelId="lead-stage-label"
                      label="Stage"
                      value={stage}
                      onChange={(e) => {
                        const next = e.target.value;
                        setStage(next);
                        // Dead and Lost go together, and a lead opened again is neither.
                        if (next === 'lost') setTemperature('dead');
                        else if (stage === 'lost') setTemperature(lead.stage !== 'lost' && lead.temperature ? lead.temperature : 'cold');
                      }}
                    >
                      {stageChoices.map((opt) => (
                        <MenuItem key={opt.value} value={opt.value}>
                          {stageDeskLabel(opt.value, marketingLead)}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth size="small" disabled={!canWrite}>
                    <InputLabel id="lead-temp-label">Status</InputLabel>
                    <Select
                      labelId="lead-temp-label"
                      label="Status"
                      value={temperature}
                      onChange={(e) => {
                        setTemperature(e.target.value);
                        if (e.target.value === 'dead') setStage('lost');
                      }}
                      disabled={!canWrite || stage === 'lost'}
                    >
                      {TEMPERATURE_OPTIONS.map((opt) => (
                        <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                {stage === 'lost' && (
                  <Grid item xs={12}>
                    <FormControl fullWidth size="small" required disabled={!canWrite}>
                      <InputLabel id="lead-lost-label">Lost reason</InputLabel>
                      <Select
                        labelId="lead-lost-label"
                        label="Lost reason"
                        value={lostReason}
                        onChange={(e) => setLostReason(e.target.value)}
                      >
                        {LOST_REASON_OPTIONS.map((opt) => (
                          <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                )}
                <Grid item xs={12}>
                  <ProjectPicker
                    label="Project name"
                    value={project}
                    onChange={(next) => next && setProject(next)}
                    disabled={!canWrite}
                    canAdd={canAddSalesProject()}
                    helperText={lead.projectName && !lead.projectId ? `Typed earlier: ${lead.projectName}. Pick it from the list to link it.` : undefined}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth size="small" disabled={!canWrite}>
                    <InputLabel id="lead-next-action-label">Next action</InputLabel>
                    <Select
                      labelId="lead-next-action-label"
                      label="Next action"
                      value={nextAction}
                      onChange={(e) => setNextAction(e.target.value)}
                    >
                      <MenuItem value="">
                        <em>None</em>
                      </MenuItem>
                      {NEXT_ACTION_OPTIONS.map((opt) => (
                        <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <DateField
                    mode="datetime"
                    label="Follow-up due"
                    value={nextFollowUpAt}
                    onChange={setNextFollowUpAt}
                    disabled={!canWrite}
                  />
                </Grid>
              </Grid>
              <Typography variant="body2" sx={{ mt: 1.5, color: 'text.secondary' }}>
                Status: {lead.status || 'open'}
                {' · '}
                CRM source: {lead.sourceLabel || CRM_SOURCE_LABEL[lead.crmSource || ''] || lead.crmSource || '-'}
              </Typography>
            </Box>
          </Section>

          <Section title="Stage history">
            <Box sx={{ py: 1.25 }}>
              {activitiesQuery.isLoading && (
                <Typography variant="body2" color="text.secondary">Loading activity…</Typography>
              )}
              {!activitiesQuery.isLoading && stageChanges.length === 0 && (
                <Typography variant="body2" color="text.secondary">No stage changes yet.</Typography>
              )}
              {stageChanges.map((row) => (
                <Box key={row._id} sx={{ mb: 1.25 }}>
                  <Typography variant="caption" color="text.secondary">
                    {row.createdAt ? new Date(row.createdAt).toLocaleString() : ''}
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {activityLabel(row)}
                  </Typography>
                  {row.note && (
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                      {row.note}
                    </Typography>
                  )}
                  <Divider sx={{ mt: 1 }} />
                </Box>
              ))}
            </Box>
          </Section>

          {canOutperoCall && (lead.lastCallStatus || lead.lastCallSummary || lead.lastCallOutcome) && (
            <Section title="Last AI call">
              <FieldRow label="Status">
                {leadCallStatusLabel(lead)}
            </FieldRow>
              {lead.lastCallOutcome && (
                <>
            <Divider />
                  <FieldRow label="Outcome">{lead.lastCallOutcome}</FieldRow>
                </>
              )}
              {lead.lastCallSummary && (
              <>
                <Divider />
                  <FieldRow label="Summary">{lead.lastCallSummary}</FieldRow>
              </>
            )}
              {lead.lastCallAt && (
              <>
                <Divider />
                  <FieldRow label="When">
                    {new Date(lead.lastCallAt).toLocaleString()}
                  </FieldRow>
                </>
              )}
              {lead.lastCallRecordingUrl && (
                <>
                  <Divider />
                  <FieldRow label="Recording">
                    <Link href={lead.lastCallRecordingUrl} target="_blank" rel="noopener noreferrer" underline="hover">
                      Open recording
                    </Link>
                  </FieldRow>
              </>
            )}
          </Section>
          )}

          {visitorNote && !hasForm && (
            <Section title="Visitor message">
              <Box sx={{ py: 1.25 }}>
                <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', color: 'text.primary' }}>
                  {visitorNote}
                </Typography>
              </Box>
            </Section>
          )}

          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

          <Section title="Brochures and links">
            <Box sx={{ py: 1.25 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.25 }}>
                WhatsApp files land here when the inbound webhook is live. If a brochure
                already sat in the chat, upload that PDF here. If the customer sent a link, add it here.
              </Typography>
              {canWrite ? (
                <Button
                  component="label"
                  variant="outlined"
                  size="small"
                  disabled={fileBusyId === 'upload'}
                  sx={{ textTransform: 'none', fontWeight: 600, mb: 1.5 }}
                >
                  {fileBusyId === 'upload' ? 'Saving…' : 'Upload brochure'}
                  <input
                    hidden
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,application/pdf,image/*"
                    onChange={(e) => {
                      const picked = e.target.files?.[0] || null;
                      e.target.value = '';
                      void onPickBrochure(picked);
                    }}
                  />
                </Button>
              ) : null}
              {canWrite ? (
                <Button
                  variant="outlined"
                  size="small"
                  aria-expanded={linkOpen}
                  onClick={() => {
                    setFileError('');
                    if (linkOpen) closeLink();
                    else setLinkOpen(true);
                  }}
                  sx={{ textTransform: 'none', fontWeight: 600, mb: 1.5, ml: 1 }}
                >
                  Add link
                </Button>
              ) : null}
              {canWrite && linkOpen ? (
                <Stack
                  component="form"
                  spacing={1.25}
                  sx={{ mb: 1.5 }}
                  onSubmit={(e: React.FormEvent) => {
                    e.preventDefault();
                    void onAddLink();
                  }}
                >
                  <TextField
                    autoFocus
                    fullWidth
                    size="small"
                    label="Document link"
                    placeholder="Paste the Google Drive or other link"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    inputProps={{ maxLength: 2000, inputMode: 'url', autoComplete: 'off' }}
                  />
                  <TextField
                    fullWidth
                    size="small"
                    label="Name (optional)"
                    placeholder="e.g. Cost sheet"
                    value={linkTitle}
                    onChange={(e) => setLinkTitle(e.target.value)}
                    inputProps={{ maxLength: 120, autoComplete: 'off' }}
                  />
                  <Stack direction="row" spacing={1}>
                    <Button
                      type="submit"
                      variant="contained"
                      size="small"
                      disabled={!linkUrl.trim() || fileBusyId === 'link'}
                      sx={{ textTransform: 'none', fontWeight: 600 }}
                    >
                      {fileBusyId === 'link' ? 'Saving…' : 'Save link'}
                    </Button>
                    <Button size="small" onClick={closeLink} sx={{ textTransform: 'none' }}>
                      Cancel
                    </Button>
                  </Stack>
                </Stack>
              ) : null}
              {fileError && (
                <Alert severity="error" sx={{ mb: 1.5 }}>{fileError}</Alert>
              )}
              {filesQuery.isLoading && (
                <Typography variant="body2" color="text.secondary">Loading files…</Typography>
              )}
              {!filesQuery.isLoading && brochureFiles.length === 0 && (
                <Typography variant="body2" color="text.secondary">No brochures or links on this lead yet.</Typography>
              )}
              {brochureFiles.map((row) => (
                <Box key={row._id} sx={{ mb: 1.5 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {row.title || row.fileName || 'Brochure'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                    {row.kind === 'link'
                      ? `Link · ${linkHost(row.url)}`
                      : row.source === 'whatsapp' ? 'WhatsApp' : 'Team upload'}
                    {row.createdAt ? ` · ${new Date(row.createdAt).toLocaleString()}` : ''}
                    {row.senderName ? ` · ${row.senderName}` : ''}
                  </Typography>
                  <Stack direction="row" spacing={1} sx={{ mt: 0.75 }} flexWrap="wrap">
                    <Button
                      size="small"
                      href={row.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      sx={{ textTransform: 'none' }}
                    >
                      Open
                    </Button>
                  </Stack>
                  <Divider sx={{ mt: 1 }} />
                </Box>
              ))}
            </Box>
          </Section>

          <Section title="Brand Audit and Strategy">
            <Box sx={{ py: 1.25 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.25 }}>
                Claude, GPT, or Grok can save this report onto the lead. The team can also
                upload the PDF here. Filename: Project-or-Builder-Brand-Audit-and-Strategy.pdf
              </Typography>
              {canWrite ? (
                <Button
                  component="label"
                  variant="outlined"
                  size="small"
                  disabled={fileBusyId === 'report'}
                  sx={{ textTransform: 'none', fontWeight: 600, mb: 1.5 }}
                >
                  {fileBusyId === 'report' ? 'Saving…' : 'Upload report PDF'}
                  <input
                    hidden
                    type="file"
                    accept=".pdf,.md,application/pdf,text/markdown"
                    onChange={(e) => {
                      const picked = e.target.files?.[0] || null;
                      e.target.value = '';
                      void onPickReport(picked);
                    }}
                  />
                </Button>
              ) : null}
              {!filesQuery.isLoading && reportFiles.length === 0 && (
                <Typography variant="body2" color="text.secondary">No Brand Audit and Strategy file yet.</Typography>
              )}
              {reportFiles.map((row) => (
                <Box key={row._id} sx={{ mb: 1.5 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {row.title || 'Brand Audit and Strategy'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                    {row.fileName || ''}
                    {row.agentName ? ` · ${row.agentName}` : ''}
                    {row.createdAt ? ` · ${new Date(row.createdAt).toLocaleString()}` : ''}
                  </Typography>
                  <Button
                    size="small"
                    href={row.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{ textTransform: 'none', mt: 0.5 }}
                  >
                    Open
                  </Button>
                  <Divider sx={{ mt: 1 }} />
                </Box>
              ))}
            </Box>
          </Section>

          <Box sx={{ mb: 3 }}>
            <Typography
              variant="overline"
              sx={{ display: 'block', color: 'text.secondary', fontWeight: 700, letterSpacing: 0.08, mb: 1 }}
            >
              Team notes
            </Typography>
            <Box
              sx={{
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 2,
                overflow: 'hidden',
                bgcolor: tokens.input,
              }}
            >
              {canWrite ? (
                <Box sx={{ px: 2, pt: 2, pb: 1.5, bgcolor: tokens.panelAlt, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <Typography variant="body2" sx={{ fontWeight: 600, mb: 1, color: 'text.primary' }}>
                    Log a call, summary, or follow-up
                  </Typography>
                  <TextField
                    fullWidth
                    multiline
                    minRows={3}
                    maxRows={8}
                    placeholder="Example: Called at 3pm, interested in coaching, send KRISAH link..."
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={onNoteKeyDown}
                    disabled={saving}
                    inputProps={{ maxLength: 4000 }}
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        bgcolor: tokens.input,
                        fontSize: '0.9rem',
                        lineHeight: 1.55,
                      },
                    }}
                  />
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 1.25, gap: 1 }}>
                    <Typography variant="caption" color="text.secondary">
                      {draft.trim().length > 0
                        ? `${draft.trim().length} / 4000 · Ctrl+Enter to save`
                        : 'Each save adds a dated entry below'}
                    </Typography>
                    <Button
                      variant="contained"
                      size="small"
                      disableElevation
                      endIcon={saving ? <CircularProgress size={14} color="inherit" /> : <SendOutlinedIcon sx={{ fontSize: 16 }} />}
                      onClick={() => void handleSaveNote()}
                      disabled={!draft.trim() || saving}
                      sx={{ textTransform: 'none', fontWeight: 600, px: 1.75 }}
                    >
                      {saving ? 'Saving...' : 'Save note'}
                    </Button>
                  </Box>
                  {saveError && (
                    <Alert severity="error" sx={{ mt: 1.25, py: 0 }} onClose={() => setSaveError('')}>
                      {saveError}
                    </Alert>
                  )}
                </Box>
              ) : null}

              <Box sx={{ px: 2, py: 2 }}>
                {notesLoading && notes.length === 0 && (
                  <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
                    <CircularProgress size={22} />
                  </Box>
                )}

                {!notesLoading && notesError && notes.length === 0 && (
                  <Alert severity="warning" sx={{ mb: 0 }} action={
                    <Button color="inherit" size="small" onClick={() => void loadNotes()}>Retry</Button>
                  }>
                    {notesError}
                  </Alert>
                )}

                {!notesLoading && !notesError && notes.length === 0 && (
                  <Box sx={{ py: 3.5, px: 1, textAlign: 'center', color: 'text.secondary' }}>
                    <NotesOutlinedIcon sx={{ fontSize: 28, opacity: 0.45, mb: 1 }} />
                    <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary', mb: 0.5 }}>
                      No team notes yet
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Add what you did on this lead. It shows here with date and time.
                    </Typography>
                  </Box>
                )}

                {notes.length > 0 && (
                  <Box sx={{ position: 'relative', pl: 0.5 }}>
                    {notes.map((item, index) => {
                      const when = formatNoteWhen(item.createdAt);
                      const isLast = index === notes.length - 1;
                      const isEditing = editingId === item._id;
                      const isBusy = noteBusyId === item._id;
                      const canManage = !item._id.startsWith('temp-');
                      return (
                        <Box
                          key={item._id}
                          sx={{
                            display: 'grid',
                            gridTemplateColumns: '18px 1fr',
                            gap: 1.5,
                            position: 'relative',
                            pb: isLast ? 0 : 2.25,
                          }}
                        >
                          <Box sx={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
                            {!isLast && (
                              <Box
                                sx={{
                                  position: 'absolute',
                                  top: 14,
                                  bottom: -8,
                                  width: 2,
                                  bgcolor: 'divider',
                                  borderRadius: 1,
                                }}
                              />
                            )}
                            <Box
                              sx={{
                                width: 10,
                                height: 10,
                                borderRadius: '50%',
                                bgcolor: 'primary.main',
                                mt: 0.55,
                                boxShadow: `0 0 0 3px ${tokens.goldSoft}`,
                                zIndex: 1,
                              }}
                            />
                          </Box>
                          <Box>
                            <Box
                              sx={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                                gap: 0.5,
                                mb: 0.6,
                              }}
                            >
                              <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.primary' }}>
                                {authorLabel(item)}
                              </Typography>
                              {deskLabel(item.desk, item.deskTab) ? (
                                <Typography variant="caption" color="text.secondary">
                                  · {deskLabel(item.desk, item.deskTab)}
                                </Typography>
                              ) : null}
                              <Typography variant="caption" color="text.secondary" title={when.full}>
                                {when.date}
                                {when.time ? ` · ${when.time}` : ''}
                              </Typography>
                              {canWrite && canManage && item.canEdit !== false && !isEditing && (
                                <Box sx={{ ml: 'auto', display: 'flex', gap: 0.25 }}>
                                  <IconButton
                                    size="small"
                                    aria-label="Edit note"
                                    onClick={() => startEditNote(item)}
                                    disabled={Boolean(noteBusyId)}
                                    sx={{ color: 'text.secondary' }}
                                  >
                                    <EditOutlinedIcon sx={{ fontSize: 16 }} />
                                  </IconButton>
                                  <IconButton
                                    size="small"
                                    aria-label="Delete note"
                                    onClick={() => handleDeleteNote(item._id)}
                                    disabled={Boolean(noteBusyId)}
                                    sx={{ color: 'text.secondary' }}
                                  >
                                    {isBusy ? <CircularProgress size={14} /> : <DeleteOutlineIcon sx={{ fontSize: 16 }} />}
                                  </IconButton>
                                </Box>
                              )}
                            </Box>
                            <Box
                              sx={{
                                border: '1px solid',
                                borderColor: isEditing ? 'primary.light' : 'divider',
                                borderRadius: 1.5,
                                px: 1.5,
                                py: 1.15,
                                bgcolor: tokens.panelAlt,
                              }}
                            >
                              {isEditing ? (
                                <>
                                  <TextField
                                    fullWidth
                                    multiline
                                    minRows={2}
                                    maxRows={8}
                                    value={editDraft}
                                    onChange={(e) => setEditDraft(e.target.value)}
                                    disabled={isBusy}
                                    inputProps={{ maxLength: 4000 }}
                                    sx={{
                                      '& .MuiOutlinedInput-root': {
                                        bgcolor: tokens.input,
                                        fontSize: '0.9rem',
                                      },
                                    }}
                                  />
                                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 1 }}>
                                    <Button
                                      size="small"
                                      onClick={cancelEditNote}
                                      disabled={isBusy}
                                      sx={{ textTransform: 'none' }}
                                    >
                                      Cancel
                                    </Button>
                                    <Button
                                      size="small"
                                      variant="contained"
                                      disableElevation
                                      startIcon={isBusy ? <CircularProgress size={12} color="inherit" /> : <CheckIcon sx={{ fontSize: 14 }} />}
                                      disabled={!editDraft.trim() || isBusy || editDraft.trim() === (item.note || '').trim()}
                                      onClick={() => void handleUpdateNote(item._id)}
                                      sx={{ textTransform: 'none', fontWeight: 600 }}
                                    >
                                      {isBusy ? 'Saving...' : 'Save'}
                                    </Button>
                                  </Box>
                                </>
                              ) : (
                                <Typography
                                  variant="body2"
                                  sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', lineHeight: 1.55 }}
                                >
                                  {item.note}
                                </Typography>
                              )}
                            </Box>
                          </Box>
                        </Box>
                      );
                    })}
                  </Box>
                )}
              </Box>
            </Box>
          </Box>



          <Section title="Contact">
            <FieldRow label="Name">{lead.name}</FieldRow>
            <Divider />
            <FieldRow label="Email">
              <LeadEmail leadId={lead._id} phone={lead.phoneNumber} email={lead.email} canEdit={canWrite && currentCrmSeat() === 'crm_admin'} />
            </FieldRow>
            <Divider />
            <FieldRow label="Phone">
              <Link href={`tel:${lead.phoneNumber}`} underline="hover">{lead.phoneNumber}</Link>
            </FieldRow>
            {lead.company && (
              <>
                <Divider />
                <FieldRow label="Company name">{lead.company}</FieldRow>
              </>
            )}
            {lead.projectName && (
              <>
                <Divider />
                <FieldRow label="Project name">{lead.projectName}</FieldRow>
              </>
            )}
          </Section>

          <Section title="Capture">
            <FieldRow label="Lead source">
              {leadSourceLabel(lead)}
              {lead.pageSource ? ` · ${lead.pageSource}` : ''}
            </FieldRow>
            <Divider />
            <FieldRow label="Intent">{INTENT_LABEL[lead.intent || ''] || lead.intent || 'Enquiry'}</FieldRow>
            <Divider />
            <FieldRow label="Service">
              {lead.recommendedService
                ? (SERVICE_LABEL[lead.recommendedService] || lead.recommendedService)
                : '-'}
            </FieldRow>
            <Divider />
            <FieldRow label="Received">
              {lead.createdAt ? new Date(lead.createdAt).toLocaleString() : '-'}
            </FieldRow>
            {lead.formSubmittedAt && (
              <>
                <Divider />
                <FieldRow label="Form submitted">
                  {new Date(lead.formSubmittedAt).toLocaleString()}
                </FieldRow>
              </>
            )}
            {lead.enquiries && lead.enquiries > 1 && (
              <>
                <Divider />
                <FieldRow label="Touches">{String(lead.enquiries)}</FieldRow>
              </>
            )}
            <Divider />
            <FieldRow label="KRISAH">
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <KrisahStatusChip lead={lead} />
                {lead.krisahCompletedAt
                  ? ` · ${new Date(lead.krisahCompletedAt).toLocaleDateString()}`
                  : ''}
              </Box>
            </FieldRow>
          </Section>

          {hasForm ? null : (
          <Section title={`Form answers${trackLabel ? ` · ${trackLabel}` : ''}`}>
            {formRows.length ? (
              formRows.map((row, index) => (
                <React.Fragment key={`${row.key}-${index}`}>
                  {index > 0 && <Divider />}
                  <Box sx={{ py: 1.1 }}>
                    <Typography
                      variant="caption"
                      sx={{ display: 'block', color: 'text.secondary', fontWeight: 600, mb: 0.35 }}
                    >
                      {row.question}
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{ color: 'text.primary', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
                    >
                      {row.answer}
                    </Typography>
                  </Box>
                </React.Fragment>
              ))
            ) : (
              <Typography variant="body2" sx={{ py: 1.25, color: 'text.secondary' }}>
                No form answers on this lead.
              </Typography>
            )}
          </Section>
          )}

          {!!lead.contentDownloads?.length && (
            <Section title="Content downloads">
              {lead.contentDownloads.map((item, index) => (
                <React.Fragment key={`${item.fileId || item.fileName || index}`}>
                  {index > 0 && <Divider />}
                  <FieldRow label={item.date || item.at || `File ${index + 1}`}>
                    {item.title || item.fileName || item.fileId || '-'}
                  </FieldRow>
                </React.Fragment>
              ))}
            </Section>
          )}
        </Box>

        <Box
          sx={{
            px: 3,
            py: 2,
            borderTop: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 1,
            bgcolor: 'background.paper',
          }}
        >
          <Button onClick={handleClose} variant="outlined">
            Close
          </Button>
          {showForm && shownBrief ? (
            <Button variant="outlined" startIcon={<PrintOutlinedIcon />} onClick={() => printBrief(shownBrief.doc)}>
              Print
            </Button>
          ) : null}
          {showForm && hasBrief && canWrite && briefIndex === 0 ? (
            <Button variant="contained" startIcon={<EditOutlinedIcon />} onClick={() => setBriefEditing(true)}>
              Edit
            </Button>
          ) : null}
          {canWrite && showFollowUp ? (
            <Button
              onClick={() => saveMutation.mutate()}
              variant="contained"
              disabled={!canSave || saveMutation.isPending}
            >
              {saveMutation.isPending ? 'Saving…' : 'Save CRM'}
            </Button>
          ) : null}
        </Box>
      </Box>
    </Drawer>

    {briefEditing ? <LeadBriefEditor lead={lead} onClose={() => setBriefEditing(false)} /> : null}

    {allowHandToSales ? (
      <HandToSalesDialog lead={lead} open={handOpen} onClose={() => setHandOpen(false)} onDone={handleClose} />
    ) : null}

    <Dialog open={waOpen} onClose={() => !waSending && setWaOpen(false)} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 700, pr: 6, position: 'relative' }}>
        Send WhatsApp
        <IconButton
          aria-label="Close WhatsApp send"
          onClick={() => !waSending && setWaOpen(false)}
          size="small"
          sx={{ position: 'absolute', right: 12, top: 12 }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Sends an approved template to {lead.phoneNumber || 'this lead'} via AiSensy.
          Auto follow-ups stay off until you enable them later.
        </Typography>
        {waLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
            <CircularProgress size={28} />
          </Box>
        ) : (
          <FormControl fullWidth size="small" disabled={!waConfigured || !waTemplates.length}>
            <InputLabel id="wa-template-label">Template</InputLabel>
            <Select
              labelId="wa-template-label"
              label="Template"
              value={waCampaign}
              onChange={(e) => setWaCampaign(String(e.target.value))}
            >
              {waTemplates.map((t) => (
                <MenuItem key={t.key} value={t.key}>
                  {t.label}
                  {t.campaignName ? ` (${t.campaignName})` : ''}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
        {waError && (
          <Alert severity="error" sx={{ mt: 2, py: 0 }}>{waError}</Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={() => setWaOpen(false)} disabled={waSending} sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disableElevation
          onClick={() => void handleSendWhatsapp()}
          disabled={waSending || waLoading || !waCampaign || !waConfigured}
          startIcon={
            waSending
              ? <CircularProgress size={14} color="inherit" />
              : <WhatsAppIcon sx={{ fontSize: 16 }} />
          }
          sx={{ textTransform: 'none', fontWeight: 600, bgcolor: tokens.success, '&:hover': { bgcolor: tokens.successSoft } }}
        >
          {waSending ? 'Sending…' : 'Send message'}
        </Button>
      </DialogActions>
    </Dialog>

    <ConfirmDialog
      open={Boolean(deleteNoteId)}
      title="Delete this note?"
      description="This cannot be undone."
      confirmLabel="Delete"
      tone="danger"
      loading={Boolean(deleteNoteId) && noteBusyId === deleteNoteId}
      onConfirm={() => void confirmDeleteNote()}
      onClose={() => setDeleteNoteId(null)}
    />
    </>
  );
};

export default LeadModal;
