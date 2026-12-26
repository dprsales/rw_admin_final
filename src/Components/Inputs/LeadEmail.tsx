import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
} from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateLead } from '../../api/services';

/** Leads saved without an email get a stand-in address; never show it as real. */
export function realEmail(email?: string): string {
  const value = String(email || '').trim();
  if (/@no-email\.invalid$/i.test(value) || /^(import|sheet|desk)\+/i.test(value)) return '';
  return value;
}

type Props = { leadId: string; phone?: string; email?: string; canEdit: boolean };

/** A lead's email with a pencil to correct or remove it. The change shows on the timeline. */
const LeadEmail: React.FC<Props> = ({ leadId, phone, email, canEdit }) => {
  const queryClient = useQueryClient();
  const [shown, setShown] = useState(realEmail(email));
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  useEffect(() => setShown(realEmail(email)), [email, leadId]);

  const next = draft.trim().toLowerCase();
  const valid = !next || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(next);

  const save = useMutation({
    mutationFn: () =>
      updateLead(leadId, {
        email: next || `desk+${String(phone || '').replace(/\D/g, '').slice(-10) || leadId}@no-email.invalid`,
      }),
    onSuccess: () => {
      setShown(next);
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-activities', leadId] });
    },
  });
  const message = (save.error as { response?: { data?: { message?: string | string[] } } } | null)?.response?.data?.message;

  const edit = () => {
    setDraft(shown);
    save.reset();
    setOpen(true);
  };

  const dialog = (
    <Dialog open={open} onClose={() => !save.isPending && setOpen(false)} fullWidth maxWidth="xs">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (valid && next !== shown && !save.isPending) save.mutate();
        }}
      >
        <DialogTitle>{shown ? 'Correct the email' : 'Add an email'}</DialogTitle>
        <DialogContent>
          {save.isError ? (
            <Alert severity="error" sx={{ mb: 2 }}>
              {(Array.isArray(message) ? message.join(' ') : message) || 'Could not save. Try again.'}
            </Alert>
          ) : null}
          <TextField
            autoFocus
            fullWidth
            size="small"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="name@gmail.com"
            error={!valid}
            helperText={!valid ? 'Enter a full email, like name@gmail.com' : shown ? 'Leave it empty to remove the email.' : ' '}
            inputProps={{ inputMode: 'email', autoComplete: 'off', 'aria-label': 'Email' }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setOpen(false)} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={!valid || next === shown || save.isPending}>
            {save.isPending ? 'Saving…' : 'Save email'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );

  return (
    <>
      {shown ? <a href={`mailto:${shown}`} style={{ color: 'inherit' }}>{shown}</a> : canEdit ? null : <span>No email</span>}
      {canEdit ? (
        shown ? (
          <IconButton size="small" onClick={edit} aria-label="Correct the email" title="Correct the email" sx={{ ml: 0.25, p: 0.5, color: 'inherit' }}>
            <EditOutlinedIcon sx={{ fontSize: 16 }} />
          </IconButton>
        ) : (
          <button type="button" className="lead-email-add" onClick={edit}>
            Add email
          </button>
        )
      ) : null}
      {dialog}
    </>
  );
};

export default LeadEmail;
