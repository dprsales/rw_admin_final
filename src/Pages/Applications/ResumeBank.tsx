import React, { useEffect, useState } from 'react';
import {
  Autocomplete,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Pagination,
  Skeleton,
  TextField,
  Tooltip,
} from '@mui/material';
import {
  Add,
  BadgeOutlined,
  ChevronRight,
  Close,
  EmailOutlined,
  FilterAltOffOutlined,
  FolderSharedOutlined,
  PersonOutline,
  PhoneOutlined,
  Search,
  WarningAmberOutlined,
  WorkOutline,
} from '@mui/icons-material';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import PageHeader from '../../Components/PageHeader';
import EmptyState from '../../Components/EmptyState';
import DateField from '../../Components/Inputs/DateField';
import { tokens } from '../../Theme/tokens';
import { WriteOnly } from '../../utils/menuWrite';
import { createResumePerson, getResumeBank } from '../../api/services';
import type { ResumeBankListParams, ResumeBankRow, ResumeSource, ResumeStatus } from '../../api/services';
import { FILE_LABEL_NAMES, RESUME_SOURCE_LABELS, RESUME_STATUS_LABELS, formatShortDate, resumeBankError } from './resumeBankShared';
import { FileDropZone, IconField, PersonAvatar, StatTile, StatusChip, STATUS_TONE } from './ResumeBankParts';
import { ResumeBankTheme } from './ResumeBankTheme';

const PAGE_SIZE = 25;
const EMPTY_FILTERS: ResumeBankListParams = { role: '', source: '', status: '', label: '', from: '', to: '' };
const STATUSES = Object.keys(RESUME_STATUS_LABELS) as ResumeStatus[];

const AddPersonDialog: React.FC<{ open: boolean; roles: string[]; onClose: () => void }> = ({ open, roles, onClose }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: '', email: '', phone: '', role: '' });
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    if (open) {
      setForm({ name: '', email: '', phone: '', role: '' });
      setFile(null);
    }
  }, [open]);

  const save = useMutation({
    mutationFn: () => {
      const data = new FormData();
      Object.entries(form).forEach(([k, v]) => v.trim() && data.append(k, v.trim()));
      if (file) data.append('file', file);
      return createResumePerson(data);
    },
    onSuccess: ({ person, created }) => {
      queryClient.invalidateQueries({ queryKey: ['resume-bank'] });
      toast.success(created ? 'Person added' : 'Already in the bank (same email or phone). File added to them.');
      onClose();
      navigate(`/applications/resume-bank/${person._id}`);
    },
    onError: (error) => toast.error(resumeBankError(error, 'Could not save. Please try again.')),
  });

  const canSave = !!(form.name.trim() || form.email.trim() || form.phone.trim());

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ pr: 6 }}>
        Add a person
        <div className="tw-mt-1 tw-text-sm tw-font-normal" style={{ color: tokens.textMuted }}>
          If the email or phone is already in the bank, the file goes to that person.
        </div>
        <IconButton onClick={onClose} sx={{ position: 'absolute', right: 12, top: 12 }} aria-label="Close">
          <Close />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        <div className="tw-grid tw-grid-cols-1 tw-gap-4 tw-pt-2 sm:tw-grid-cols-2">
          <IconField id="rb-add-name" autoComplete="name" label="Full name" icon={<PersonOutline fontSize="small" />} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} fullWidth />
          <Autocomplete
            id="rb-add-role"
            freeSolo
            options={roles}
            value={form.role}
            onInputChange={(_, v) => setForm((f) => ({ ...f, role: v }))}
            renderInput={(params) => <TextField {...params} label="Role" placeholder="Sales Manager" />}
          />
          <IconField id="rb-add-email" autoComplete="email" label="Email" type="email" icon={<EmailOutlined fontSize="small" />} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} fullWidth />
          <IconField id="rb-add-phone" autoComplete="tel" label="Phone" icon={<PhoneOutlined fontSize="small" />} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} fullWidth />
          <div className="sm:tw-col-span-2">
            <FileDropZone file={file} onFile={setFile} />
          </div>
        </div>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!canSave || save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? 'Saving...' : 'Save person'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

const PersonRow: React.FC<{ row: ResumeBankRow; onOpen: () => void }> = ({ row, onOpen }) => (
  <button
    type="button"
    onClick={onOpen}
    className="tw-group tw-grid tw-w-full tw-grid-cols-1 tw-items-center tw-gap-3 tw-border-0 tw-border-b tw-border-solid tw-px-5 tw-py-4 tw-text-left tw-transition-colors md:tw-grid-cols-[minmax(240px,2fr)_minmax(150px,1fr)_minmax(140px,1fr)_120px_130px_24px]"
    style={{ borderColor: tokens.border, background: 'transparent', font: 'inherit', color: tokens.text, cursor: 'pointer' }}
    onMouseEnter={(e) => (e.currentTarget.style.background = tokens.hover)}
    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
  >
    <div className="tw-flex tw-min-w-0 tw-items-center tw-gap-3">
      <PersonAvatar name={row.name} email={row.email} />
      <div className="tw-min-w-0">
        <div className="tw-truncate tw-font-semibold">{row.name || 'Name not known'}</div>
        <div className="tw-truncate tw-text-xs" style={{ color: tokens.textMuted }}>
          {[row.email, row.phone].filter(Boolean).join('  ·  ') || 'No contact details'}
        </div>
      </div>
    </div>
    <div className="tw-flex tw-items-center tw-gap-1.5 tw-text-sm">
      <WorkOutline sx={{ fontSize: 16, color: tokens.textMuted }} />
      <span className="tw-truncate">{row.role || 'No role'}</span>
    </div>
    <div className="tw-flex tw-flex-wrap tw-gap-1">
      {(row.sources?.length ? row.sources : [row.source]).map((s) => (
        <Chip key={s} size="small" variant="outlined" label={RESUME_SOURCE_LABELS[s] || s} sx={{ borderColor: tokens.border, color: tokens.textMuted }} />
      ))}
    </div>
    <div className="tw-flex tw-flex-wrap tw-items-center tw-gap-1 tw-text-sm" style={{ color: tokens.textMuted }}>
      <span>{row.fileCount} {row.fileCount === 1 ? 'file' : 'files'}</span>
      {row.needsCheck && (
        <Tooltip title="A file needs checking">
          <WarningAmberOutlined sx={{ fontSize: 16, color: STATUS_TONE.interviewed.fg }} />
        </Tooltip>
      )}
      {row.hasSensitive && <Chip size="small" color="error" variant="outlined" label={FILE_LABEL_NAMES.sensitive} />}
    </div>
    <div className="tw-flex tw-flex-col tw-items-start tw-gap-1">
      <StatusChip status={row.status} />
      <span className="tw-text-[11px]" style={{ color: tokens.textMuted }}>{formatShortDate(row.receivedAt)}</span>
    </div>
    <ChevronRight className="tw-hidden md:tw-block" sx={{ color: tokens.textMuted }} />
  </button>
);

const ResumeBank: React.FC = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState<ResumeBankListParams>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const params = { ...filters, q, page, limit: PAGE_SIZE };
  const { data, isPending, error } = useQuery({
    queryKey: ['resume-bank', params],
    queryFn: () => getResumeBank(params),
    placeholderData: keepPreviousData,
  });

  const setFilter = (key: keyof ResumeBankListParams, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  const items = data?.items || [];
  const roles = data?.roles || [];
  const counts = data?.counts || {};
  const pages = Math.max(1, Math.ceil((data?.total || 0) / PAGE_SIZE));
  const hasFilters = !!(q || Object.values(filters).some(Boolean));

  return (
    <ResumeBankTheme>
    <div className="tw-p-2 sm:tw-p-4">
      <PageHeader
        title="Resume bank"
        description="Every candidate resume we hold, one row per person. Files open through a private link that lasts 5 minutes."
        crumbs={[{ label: 'Careers', to: '/applications' }, { label: 'Resume bank' }]}
        actions={
          <WriteOnly>
            <Button variant="contained" startIcon={<Add />} onClick={() => setAddOpen(true)}>
              Add person
            </Button>
          </WriteOnly>
        }
      />

      <div className="tw-mb-4 tw-flex tw-flex-wrap tw-gap-3">
        <StatTile label="All people" value={counts.all ?? 0} active={!filters.status && !filters.label} onClick={() => setFilters(EMPTY_FILTERS)} />
        {STATUSES.map((s) => (
          <StatTile
            key={s}
            label={RESUME_STATUS_LABELS[s]}
            value={counts[s] ?? 0}
            accent={STATUS_TONE[s].fg}
            active={filters.status === s}
            onClick={() => setFilter('status', filters.status === s ? '' : s)}
          />
        ))}
        <StatTile
          label="Files to check"
          value={counts.check ?? 0}
          accent={STATUS_TONE.interviewed.fg}
          active={filters.label === 'check'}
          onClick={() => setFilter('label', filters.label === 'check' ? '' : 'check')}
        />
      </div>

      <div
        className="tw-overflow-hidden tw-rounded-[18px]"
        style={{ background: tokens.panel, boxShadow: `inset 0 1px 0 rgba(255,255,255,0.05), 0 0 0 1px ${tokens.border}, ${tokens.shadowSoft}` }}
      >
        <div className="tw-grid tw-grid-cols-1 tw-items-end tw-gap-4 tw-p-5 sm:tw-grid-cols-2 lg:tw-grid-cols-[minmax(260px,2fr)_1fr_1fr_1fr_1fr_auto]">
          <IconField
            id="rb-search"
            label="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email or phone"
            icon={<Search fontSize="small" />}
            fullWidth
          />
          <Autocomplete
            id="rb-filter-role"
            options={roles}
            value={filters.role || null}
            onChange={(_, v) => setFilter('role', v || '')}
            noOptionsText="No roles yet. They come from the imported folders."
            renderInput={(p) => (
              <TextField
                {...p}
                label="Role"
                placeholder="All roles"
                InputProps={{ ...p.InputProps, startAdornment: <BadgeOutlined fontSize="small" sx={{ ml: '4px', mr: '4px', color: tokens.textMuted }} /> }}
              />
            )}
          />
          <TextField
            select
            id="rb-filter-source"
            label="Source"
            // A select has no form field to point at: it is named through aria-labelledby instead.
            InputLabelProps={{ htmlFor: undefined }}
            value={filters.source}
            onChange={(e) => setFilter('source', e.target.value)}
            fullWidth
            SelectProps={{
              displayEmpty: true,
              renderValue: (v) =>
                v ? RESUME_SOURCE_LABELS[v as ResumeSource] : <span style={{ color: tokens.textMuted }}>All sources</span>,
            }}
          >
            <MenuItem value="">All sources</MenuItem>
            {(Object.keys(RESUME_SOURCE_LABELS) as ResumeSource[]).map((s) => (
              <MenuItem key={s} value={s}>{RESUME_SOURCE_LABELS[s]}</MenuItem>
            ))}
          </TextField>
          <DateField id="rb-filter-from" size="medium" label="Received from" value={filters.from || ''} onChange={(v) => setFilter('from', v)} max={filters.to || undefined} disableFuture />
          <DateField id="rb-filter-to" size="medium" label="Received to" value={filters.to || ''} onChange={(v) => setFilter('to', v)} min={filters.from || undefined} disableFuture />
          <div className="tw-flex tw-h-11 tw-items-center">
            <Tooltip title="Clear all filters">
              <span>
                <IconButton
                  disabled={!hasFilters}
                  onClick={() => {
                    setSearch('');
                    setFilters(EMPTY_FILTERS);
                    setPage(1);
                  }}
                >
                  <FilterAltOffOutlined />
                </IconButton>
              </span>
            </Tooltip>
          </div>
        </div>

        <div
          className="tw-hidden tw-border-0 tw-border-b tw-border-t tw-border-solid tw-px-5 tw-py-2.5 tw-text-[11px] tw-font-semibold tw-uppercase tw-tracking-wider md:tw-grid md:tw-grid-cols-[minmax(240px,2fr)_minmax(150px,1fr)_minmax(140px,1fr)_120px_130px_24px] md:tw-gap-3"
          style={{ borderColor: tokens.border, background: tokens.panelAlt, color: tokens.textMuted }}
        >
          <span>Person</span>
          <span>Role</span>
          <span>Source</span>
          <span>Files</span>
          <span>Status</span>
          <span />
        </div>

        {error ? (
          <div className="tw-p-8 tw-text-sm" style={{ color: tokens.danger }}>{resumeBankError(error, 'Unable to load the Resume bank. Please try again.')}</div>
        ) : isPending ? (
          <div className="tw-flex tw-flex-col tw-gap-3 tw-p-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="tw-flex tw-items-center tw-gap-3">
                <Skeleton variant="circular" width={40} height={40} />
                <Skeleton variant="rounded" height={40} sx={{ flex: 1 }} />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={FolderSharedOutlined}
            title={hasFilters ? 'Nobody matches these filters' : 'The Resume bank is empty'}
            description={hasFilters ? 'Try a different search or clear the filters.' : 'Resumes from Drive, Gmail and the website will show here as they come in.'}
          />
        ) : (
          items.map((row) => <PersonRow key={row._id} row={row} onOpen={() => navigate(`/applications/resume-bank/${row._id}`)} />)
        )}

        <div className="tw-flex tw-flex-wrap tw-items-center tw-justify-between tw-gap-2 tw-px-5 tw-py-3 tw-text-xs" style={{ color: tokens.textMuted }}>
          <span>{data?.total ?? 0} {hasFilters ? 'matching' : 'people'}</span>
          {pages > 1 && <Pagination size="small" count={pages} page={page} onChange={(_, p) => setPage(p)} />}
        </div>
      </div>

      <AddPersonDialog open={addOpen} roles={roles} onClose={() => setAddOpen(false)} />
    </div>
    </ResumeBankTheme>
  );
};

export default ResumeBank;
