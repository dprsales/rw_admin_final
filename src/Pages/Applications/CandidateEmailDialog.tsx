import React, { useState } from 'react';
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { sendApplicationEmail } from '../../api/services';
import { tokens } from '../../Theme/tokens';
import { Application, applicationErrorMessage } from './applicationShared';

const MAX_SUBJECT = 200;
const MAX_BODY = 5000;

/** Write a subject and message, send it to the candidate. A draft stays if the box is closed. */
const CandidateEmailDialog: React.FC<{
  open: boolean;
  application: Application;
  onClose: () => void;
}> = ({ open, application, onClose }) => {
  const queryClient = useQueryClient();
  const titleId = React.useId();
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const send = useMutation({
    mutationFn: () => sendApplicationEmail(application._id, { subject: subject.trim(), body: body.trim() }),
    onSuccess: (updated: Application) => {
      queryClient.setQueryData(['application', application._id], updated);
      toast.success(`Email sent to ${application.name || application.email}`);
      setSubject('');
      setBody('');
      onClose();
    },
  });

  const message = send.error ? applicationErrorMessage(send.error) : '';
  const ready = Boolean(subject.trim() && body.trim());
  const close = () => {
    send.reset();
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={send.isPending ? undefined : close}
      maxWidth="sm"
      fullWidth
      aria-labelledby={titleId}
      PaperProps={{
        sx: {
          backgroundColor: tokens.panel,
          border: `1px solid ${tokens.border}`,
          boxShadow: tokens.shadowStrong,
        },
      }}
    >
      <DialogTitle id={titleId}>Email candidate</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary" sx={{ wordBreak: 'break-word' }}>
            To {application.name ? `${application.name}, ` : ''}
            {application.email}
          </Typography>
          <TextField
            autoFocus
            required
            fullWidth
            label="Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            disabled={send.isPending}
            inputProps={{ maxLength: MAX_SUBJECT }}
          />
          <TextField
            required
            fullWidth
            multiline
            minRows={8}
            maxRows={16}
            label="Message"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            disabled={send.isPending}
            inputProps={{ maxLength: MAX_BODY }}
          />
          {message ? <Alert severity="error">{Array.isArray(message) ? message.join('. ') : message}</Alert> : null}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={close} disabled={send.isPending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => send.mutate()}
          disabled={!ready || send.isPending}
          startIcon={send.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          {send.isPending ? 'Sending...' : 'Send email'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default CandidateEmailDialog;
