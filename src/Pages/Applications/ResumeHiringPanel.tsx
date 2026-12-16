import React, { useState } from 'react';
import { Button, Skeleton, TextField } from '@mui/material';
import { FolderSharedOutlined } from '@mui/icons-material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import { toast } from 'react-toastify';
import { tokens } from '../../Theme/tokens';
import { WriteOnly, useCanWrite } from '../../utils/menuWrite';
import { addResumeNote, linkApplicationToResumeBank, updateResumePerson } from '../../api/services';
import type { ResumeBankPerson, ResumeStatus } from '../../api/services';
import { RESUME_STATUS_LABELS, formatShortDate, resumeBankError } from './resumeBankShared';
import { StatusChip } from './ResumeBankParts';
import { Panel, ResumeBankTheme } from './ResumeBankTheme';

const STATUSES = Object.keys(RESUME_STATUS_LABELS) as ResumeStatus[];

/**
 * Hiring status and HR notes for one website application. Stored on the person in the
 * Resume bank, so the same status and notes show there too.
 */
const ResumeHiringPanel: React.FC<{ applicationId: string }> = ({ applicationId }) => {
  const queryClient = useQueryClient();
  const canWrite = useCanWrite();
  const [note, setNote] = useState('');
  const key = ['application-hiring', applicationId];

  const { data: person, isPending, error } = useQuery({
    queryKey: key,
    queryFn: () => linkApplicationToResumeBank(applicationId),
    staleTime: 30 * 1000,
  });

  const saved = (next: ResumeBankPerson, message: string) => {
    queryClient.setQueryData(key, next);
    queryClient.invalidateQueries({ queryKey: ['applications'] });
    queryClient.invalidateQueries({ queryKey: ['resume-bank'] });
    toast.success(message);
  };

  const setStatus = useMutation({
    mutationFn: (status: ResumeStatus) => updateResumePerson(person!._id, { status }),
    onSuccess: (next) => saved(next, `Marked ${RESUME_STATUS_LABELS[next.status]}`),
    onError: (err) => toast.error(resumeBankError(err, 'Could not update the status.')),
  });
  const addNote = useMutation({
    mutationFn: () => addResumeNote(person!._id, note),
    onSuccess: (next) => {
      setNote('');
      saved(next, 'Note added');
    },
    onError: (err) => toast.error(resumeBankError(err, 'Could not add the note.')),
  });

  return (
    <ResumeBankTheme>
      <Panel
        eyebrow="Hiring"
        title="Status and HR notes"
        action={
          person && (
            <Button size="small" variant="outlined" component={RouterLink} to={`/applications/resume-bank/${person._id}`} startIcon={<FolderSharedOutlined />}>
              Resume bank
            </Button>
          )
        }
      >
        {isPending ? (
          <div className="tw-flex tw-flex-col tw-gap-2">
            <Skeleton variant="rounded" height={32} />
            <Skeleton variant="rounded" height={80} />
          </div>
        ) : error || !person ? (
          <p className="tw-m-0 tw-text-sm" style={{ color: tokens.danger }}>{resumeBankError(error, 'Could not load the hiring status.')}</p>
        ) : (
          <div className="tw-flex tw-flex-col tw-gap-5">
            <div>
              <div className="tw-mb-2 tw-text-xs tw-font-semibold" style={{ color: tokens.textMuted }}>Where this candidate is</div>
              <div className="tw-flex tw-flex-wrap tw-gap-1.5" role="radiogroup" aria-label="Hiring status">
                {STATUSES.map((s) => (
                  <StatusChip
                    key={s}
                    status={s}
                    selected={person.status === s}
                    onClick={canWrite && person.status !== s && !setStatus.isPending ? () => setStatus.mutate(s) : undefined}
                  />
                ))}
              </div>
            </div>

            <WriteOnly>
              <div className="tw-flex tw-flex-col tw-gap-2">
                <TextField
                  id={`hiring-note-${applicationId}`}
                  label="Add a note"
                  multiline
                  minRows={3}
                  placeholder="Called on 16 Dec, interested, interview Friday 11 am..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  fullWidth
                />
                <div className="tw-flex tw-justify-end">
                  <Button variant="contained" disabled={!note.trim() || addNote.isPending} onClick={() => addNote.mutate()}>
                    {addNote.isPending ? 'Saving...' : 'Add note'}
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
          </div>
        )}
      </Panel>
    </ResumeBankTheme>
  );
};

export default ResumeHiringPanel;
