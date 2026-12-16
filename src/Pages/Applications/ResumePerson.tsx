import React, { useEffect, useState } from 'react';
import { Autocomplete, Button, Chip, IconButton, MenuItem, Skeleton, TextField, Tooltip } from '@mui/material';
import {
  ArrowBack,
  CalendarMonthOutlined,
  Download,
  EmailOutlined,
  LaunchOutlined,
  OpenInNew,
  PersonOutline,
  PhoneOutlined,
  Star,
  StarOutline,
  WorkOutline,
} from '@mui/icons-material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import PageHeader from '../../Components/PageHeader';
import { tokens } from '../../Theme/tokens';
import { WriteOnly, useCanWrite } from '../../utils/menuWrite';
import { openSignedLink } from '../../utils/openSignedLink';
import {
  addResumeFile,
  addResumeNote,
  getResumeBank,
  getResumeFileLink,
  getResumePerson,
  updateResumeFile,
  updateResumePerson,
} from '../../api/services';
import type { ResumeBankPerson, ResumeFileLabel, ResumeStatus } from '../../api/services';
import {
  FILE_LABEL_NAMES,
  RESUME_SOURCE_LABELS,
  RESUME_STATUS_LABELS,
  formatShortDate,
  formatSize,
  resumeBankError,
} from './resumeBankShared';
import { FileDropZone, FileTypeIcon, IconField, PersonAvatar, StatusChip } from './ResumeBankParts';
import { Panel, ResumeBankTheme } from './ResumeBankTheme';

const STATUSES = Object.keys(RESUME_STATUS_LABELS) as ResumeStatus[];
const LABELS = Object.keys(FILE_LABEL_NAMES) as ResumeFileLabel[];

/** Section wrapper: gold eyebrow plus title. */
const Card: React.FC<{ eyebrow: string; title: string; action?: React.ReactNode; children: React.ReactNode }> = (props) => <Panel {...props} />;

const ResumePerson: React.FC = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const canWrite = useCanWrite();
  const [details, setDetails] = useState({ name: '', email: '', phone: '', role: '' });
  const [note, setNote] = useState('');
  const [newLabel, setNewLabel] = useState<ResumeFileLabel>('resume');

  const { data: person, isPending, error } = useQuery({
    queryKey: ['resume-person', id],
    queryFn: () => getResumePerson(id),
    enabled: !!id,
  });
  const { data: roleData } = useQuery({
    queryKey: ['resume-bank', 'roles'],
    queryFn: () => getResumeBank({ limit: 1 }),
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (person) setDetails({ name: person.name || '', email: person.email || '', phone: person.phone || '', role: person.role || '' });
  }, [person]);

  const onSaved = (next: ResumeBankPerson, message?: string) => {
    queryClient.setQueryData(['resume-person', id], next);
    queryClient.invalidateQueries({ queryKey: ['resume-bank'] });
    if (message) toast.success(message);
  };
  const onFail = (fallback: string) => (err: unknown) => toast.error(resumeBankError(err, fallback));

  const saveDetails = useMutation({
    mutationFn: () => updateResumePerson(id, details),
    onSuccess: (next) => onSaved(next, 'Details saved'),
    onError: onFail('Could not save the details.'),
  });
  const setStatus = useMutation({
    mutationFn: (status: ResumeStatus) => updateResumePerson(id, { status }),
    onSuccess: (next) => onSaved(next, `Marked ${RESUME_STATUS_LABELS[next.status]}`),
    onError: onFail('Could not update the status.'),
  });
  const saveNote = useMutation({
    mutationFn: () => addResumeNote(id, note),
    onSuccess: (next) => {
      setNote('');
      onSaved(next, 'Note added');
    },
    onError: onFail('Could not add the note.'),
  });
  const upload = useMutation({
    mutationFn: (file: File) => {
      const data = new FormData();
      data.append('file', file);
      data.append('label', newLabel);
      return addResumeFile(id, data);
    },
    onSuccess: (next) => onSaved(next, 'File added'),
    onError: onFail('Could not add the file.'),
  });
  const editFile = useMutation({
    mutationFn: (args: { fileId: string; label?: ResumeFileLabel; main?: boolean }) =>
      updateResumeFile(id, args.fileId, { label: args.label, main: args.main }),
    onSuccess: (next) => onSaved(next),
    onError: onFail('Could not update the file.'),
  });

  if (isPending) {
    return (
      <ResumeBankTheme>
      <div className="tw-flex tw-flex-col tw-gap-4 tw-p-4">
        <Skeleton variant="rounded" height={140} />
        <div className="tw-grid tw-gap-4 lg:tw-grid-cols-[1.6fr_1fr]">
          <Skeleton variant="rounded" height={320} />
          <Skeleton variant="rounded" height={320} />
        </div>
      </div>
      </ResumeBankTheme>
    );
  }
  if (error || !person) {
    return (
      <ResumeBankTheme>
      <div className="tw-p-4">
        <Card eyebrow="Resume bank" title="Could not open this person">
          <p className="tw-mt-0 tw-text-sm" style={{ color: tokens.danger }}>{resumeBankError(error, 'This person could not be loaded.')}</p>
          <Button startIcon={<ArrowBack />} onClick={() => navigate('/applications/resume-bank')}>Back to Resume bank</Button>
        </Card>
      </div>
      </ResumeBankTheme>
    );
  }

  const dirty =
    details.name !== (person.name || '') ||
    details.email !== (person.email || '') ||
    details.phone !== (person.phone || '') ||
    details.role !== (person.role || '');
  const mainFile = person.files.find((f) => f.main);

  return (
    <ResumeBankTheme>
    <div className="tw-p-2 sm:tw-p-4">
      <PageHeader
        title={person.name || person.email || 'Person'}
        crumbs={[
          { label: 'Careers', to: '/applications' },
          { label: 'Resume bank', to: '/applications/resume-bank' },
          { label: person.name || 'Person' },
        ]}
      />

      {/* Profile */}
      <section
        className="tw-mb-4 tw-flex tw-flex-col tw-gap-5 tw-rounded-[20px] tw-border tw-border-solid tw-p-6 md:tw-flex-row md:tw-items-center md:tw-justify-between"
        style={{
          borderColor: 'transparent',
          background: `radial-gradient(120% 140% at 0% 0%, rgba(195,155,83,0.10) 0%, rgba(195,155,83,0) 55%), ${tokens.panel}`,
          boxShadow: `inset 0 1px 0 rgba(255,255,255,0.05), 0 0 0 1px ${tokens.border}, ${tokens.shadowSoft}`,
        }}
      >
        <div className="tw-flex tw-min-w-0 tw-items-center tw-gap-4">
          <PersonAvatar name={person.name} email={person.email} size={64} />
          <div className="tw-min-w-0">
            <div className="tw-truncate tw-text-xl tw-font-bold" style={{ color: tokens.text }}>{person.name || 'Name not known'}</div>
            <div className="tw-mt-2 tw-flex tw-flex-wrap tw-gap-2">
              {person.role && <Chip size="small" icon={<WorkOutline />} label={person.role} />}
              {person.email && (
                <Chip size="small" icon={<EmailOutlined />} label={person.email} component="a" href={`mailto:${person.email}`} clickable />
              )}
              {person.phone && <Chip size="small" icon={<PhoneOutlined />} label={person.phone} component="a" href={`tel:${person.phone}`} clickable />}
              <Chip size="small" icon={<CalendarMonthOutlined />} label={`Received ${formatShortDate(person.receivedAt)}`} />
            </div>
          </div>
        </div>
        <div className="tw-flex tw-flex-col tw-gap-3 md:tw-items-end">
          <div className="tw-flex tw-flex-wrap tw-gap-1.5">
            {STATUSES.map((s) => (
              <StatusChip
                key={s}
                status={s}
                selected={person.status === s}
                onClick={canWrite && person.status !== s && !setStatus.isPending ? () => setStatus.mutate(s) : undefined}
              />
            ))}
          </div>
          {mainFile && (
            <Button variant="contained" startIcon={<OpenInNew />} onClick={() => openSignedLink(() => getResumeFileLink(id, mainFile._id))}>
              Open main resume
            </Button>
          )}
        </div>
      </section>

      <div className="tw-grid tw-gap-4 lg:tw-grid-cols-[1.6fr_1fr]">
        <div className="tw-flex tw-min-w-0 tw-flex-col tw-gap-4">
          <Card eyebrow="Documents" title={`Files (${person.files.length})`}>
            <div className="tw-flex tw-flex-col tw-gap-3">
              {person.files.length === 0 && (
                <p className="tw-m-0 tw-text-sm" style={{ color: tokens.textMuted }}>No files yet.</p>
              )}
              {person.files.map((f) => (
                <div
                  key={f._id}
                  className="tw-flex tw-flex-wrap tw-items-center tw-gap-3 tw-rounded-xl tw-border tw-border-solid tw-p-3"
                  style={{ borderColor: f.main ? 'rgba(195,155,83,0.45)' : tokens.border, background: f.main ? tokens.goldSoft : tokens.surfaceRaised }}
                >
                  <div className="tw-flex tw-h-10 tw-w-10 tw-shrink-0 tw-items-center tw-justify-center tw-rounded-lg" style={{ background: tokens.panel }}>
                    <FileTypeIcon name={f.name} />
                  </div>
                  <div className="tw-min-w-[160px] tw-flex-1">
                    <div className="tw-flex tw-items-center tw-gap-2">
                      <span className="tw-break-all tw-text-sm tw-font-semibold" style={{ color: tokens.text }}>{f.name}</span>
                      {f.main && <Chip size="small" label="Main" sx={{ height: 20, bgcolor: tokens.goldSoft, color: tokens.goldText, fontWeight: 700 }} />}
                    </div>
                    <div className="tw-text-xs" style={{ color: tokens.textMuted }}>
                      {[f.source ? RESUME_SOURCE_LABELS[f.source] : '', formatShortDate(f.addedAt), formatSize(f.size)].filter(Boolean).join('  ·  ')}
                    </div>
                  </div>
                  <TextField
                    select
                    size="small"
                    value={f.label}
                    disabled={!canWrite || editFile.isPending}
                    onChange={(e) => editFile.mutate({ fileId: f._id, label: e.target.value as ResumeFileLabel })}
                    sx={{ minWidth: 150 }}
                  >
                    {LABELS.map((l) => (
                      <MenuItem key={l} value={l}>{FILE_LABEL_NAMES[l]}</MenuItem>
                    ))}
                  </TextField>
                  <div className="tw-flex tw-items-center">
                    {f.label === 'resume' && canWrite && (
                      <Tooltip title={f.main ? 'Main resume' : 'Make this the main resume'}>
                        <span>
                          <IconButton disabled={f.main || editFile.isPending} onClick={() => editFile.mutate({ fileId: f._id, main: true })}>
                            {f.main ? <Star sx={{ color: tokens.goldText }} /> : <StarOutline />}
                          </IconButton>
                        </span>
                      </Tooltip>
                    )}
                    <Tooltip title="Open">
                      <IconButton onClick={() => openSignedLink(() => getResumeFileLink(id, f._id))}>
                        <OpenInNew />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Download">
                      <IconButton onClick={() => openSignedLink(() => getResumeFileLink(id, f._id, true))}>
                        <Download />
                      </IconButton>
                    </Tooltip>
                  </div>
                </div>
              ))}
              <WriteOnly>
                <div className="tw-mt-1 tw-grid tw-gap-3 sm:tw-grid-cols-[170px_1fr] sm:tw-items-end">
                  <TextField select id="rp-add-as" InputLabelProps={{ htmlFor: undefined }} label="Add as" value={newLabel} onChange={(e) => setNewLabel(e.target.value as ResumeFileLabel)}>
                    {LABELS.map((l) => (
                      <MenuItem key={l} value={l}>{FILE_LABEL_NAMES[l]}</MenuItem>
                    ))}
                  </TextField>
                  <FileDropZone compact disabled={upload.isPending} onFile={(f) => upload.mutate(f)} hint={upload.isPending ? 'Uploading...' : 'Up to 10 MB. Stored privately.'} />
                </div>
              </WriteOnly>
            </div>
          </Card>

          <Card eyebrow="Team" title="HR notes">
            <WriteOnly>
              <div className="tw-mb-5 tw-flex tw-flex-col tw-gap-2">
                <TextField
                  multiline
                  minRows={3}
                  placeholder="What did you learn about this candidate? Call outcome, interview feedback, next step..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  fullWidth
                />
                <div className="tw-flex tw-justify-end">
                  <Button variant="contained" disabled={!note.trim() || saveNote.isPending} onClick={() => saveNote.mutate()}>
                    {saveNote.isPending ? 'Saving...' : 'Add note'}
                  </Button>
                </div>
              </div>
            </WriteOnly>
            {person.notes.length === 0 ? (
              <p className="tw-m-0 tw-text-sm" style={{ color: tokens.textMuted }}>No notes yet.</p>
            ) : (
              <ol className="tw-m-0 tw-list-none tw-p-0">
                {person.notes.map((n, i) => (
                  <li key={n._id} className="tw-relative tw-pb-4 tw-pl-6">
                    {i < person.notes.length - 1 && (
                      <span className="tw-absolute tw-bottom-0 tw-left-[5px] tw-top-3 tw-w-px" style={{ background: tokens.border }} />
                    )}
                    <span className="tw-absolute tw-left-0 tw-top-1.5 tw-h-[11px] tw-w-[11px] tw-rounded-full" style={{ background: tokens.gold }} />
                    <div className="tw-whitespace-pre-wrap tw-text-sm" style={{ color: tokens.text }}>{n.text}</div>
                    <div className="tw-mt-1 tw-text-xs" style={{ color: tokens.textMuted }}>
                      {[n.byName, formatShortDate(n.at)].filter(Boolean).join('  ·  ')}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="tw-flex tw-min-w-0 tw-flex-col tw-gap-4">
          <Card eyebrow="Candidate" title="Details">
            <div className="tw-flex tw-flex-col tw-gap-3">
              <IconField id="rp-name" label="Full name" icon={<PersonOutline fontSize="small" />} value={details.name} disabled={!canWrite} onChange={(e) => setDetails({ ...details, name: e.target.value })} fullWidth />
              <IconField id="rp-email" label="Email" icon={<EmailOutlined fontSize="small" />} value={details.email} disabled={!canWrite} onChange={(e) => setDetails({ ...details, email: e.target.value })} fullWidth />
              <IconField id="rp-phone" label="Phone" icon={<PhoneOutlined fontSize="small" />} value={details.phone} disabled={!canWrite} onChange={(e) => setDetails({ ...details, phone: e.target.value })} fullWidth />
              <Autocomplete
                id="rp-role"
                freeSolo
                disabled={!canWrite}
                options={roleData?.roles || []}
                value={details.role}
                onInputChange={(_, v) => setDetails((d) => ({ ...d, role: v }))}
                noOptionsText="Type a role"
                renderInput={(p) => <TextField {...p} label="Role" placeholder="Sales Manager" />}
              />
              {person.otherEmails?.length > 0 && (
                <div className="tw-text-xs" style={{ color: tokens.textMuted }}>Also seen as {person.otherEmails.join(', ')}</div>
              )}
              <div className="tw-flex tw-flex-wrap tw-items-center tw-gap-1.5 tw-text-xs" style={{ color: tokens.textMuted }}>
                Came from
                {(person.sources?.length ? person.sources : [person.source]).map((s) => (
                  <Chip key={s} size="small" variant="outlined" label={RESUME_SOURCE_LABELS[s] || s} />
                ))}
              </div>
              <WriteOnly>
                <div className="tw-flex tw-justify-end tw-gap-2">
                  {dirty && (
                    <Button onClick={() => setDetails({ name: person.name || '', email: person.email || '', phone: person.phone || '', role: person.role || '' })}>
                      Undo
                    </Button>
                  )}
                  <Button variant="contained" disabled={!dirty || saveDetails.isPending} onClick={() => saveDetails.mutate()}>
                    {saveDetails.isPending ? 'Saving...' : 'Save details'}
                  </Button>
                </div>
              </WriteOnly>
            </div>
          </Card>

          <Card eyebrow="Linked" title="Website applications">
            {person.applications.length === 0 ? (
              <p className="tw-m-0 tw-text-sm" style={{ color: tokens.textMuted }}>No careers form application with this email or phone.</p>
            ) : (
              <div className="tw-flex tw-flex-col tw-gap-2">
                {person.applications.map((a) => (
                  <RouterLink
                    key={a._id}
                    to={`/applications/${a._id}`}
                    className="tw-flex tw-items-center tw-justify-between tw-gap-3 tw-rounded-xl tw-border tw-border-solid tw-px-4 tw-py-3 tw-no-underline"
                    style={{ borderColor: tokens.border, background: tokens.surfaceRaised, color: tokens.text }}
                  >
                    <span className="tw-min-w-0">
                      <span className="tw-block tw-truncate tw-text-sm tw-font-semibold">{a.jobTitle || 'Application'}</span>
                      <span className="tw-text-xs" style={{ color: tokens.textMuted }}>{[a.referenceNo, formatShortDate(a.createdAt)].filter(Boolean).join('  ·  ')}</span>
                    </span>
                    <LaunchOutlined fontSize="small" sx={{ color: tokens.textMuted }} />
                  </RouterLink>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
    </ResumeBankTheme>
  );
};

export default ResumePerson;
