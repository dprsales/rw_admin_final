import React, { useRef } from 'react';
import { Box, Button, IconButton, SwipeableDrawer, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { NOTE_TONE, tokens } from '../../Theme/tokens';
import LeadNotesList, { notesLabel, type LeadNotesInfo } from './LeadNotesList';

type Props = {
  /** The lead whose notes are open, or null when closed. */
  info: LeadNotesInfo | null;
  onClose: () => void;
  onOpenLead: (leadId: string) => void;
};

/** Phones have no hover: a tap on the note opens this sheet from the bottom. Swipe it down to close. */
const LeadNotesSheet: React.FC<Props> = ({ info, onClose, onOpenLead }) => {
  // Keeps the notes on screen while the sheet slides away.
  const lastRef = useRef(info);
  if (info) lastRef.current = info;
  const shown = lastRef.current;

  return (
    <SwipeableDrawer
      anchor="bottom"
      open={Boolean(info)}
      onOpen={() => undefined}
      onClose={onClose}
      disableSwipeToOpen
      disableDiscovery
      sx={{ zIndex: (theme) => theme.zIndex.modal }}
      PaperProps={{
        'aria-label': `Notes on ${shown?.leadName || 'this lead'}`,
        sx: {
          mx: 'auto',
          width: '100%',
          maxWidth: 640,
          maxHeight: 'min(88dvh, 100dvh - 16px)',
          overflow: 'hidden',
          bgcolor: tokens.menu,
          borderTop: `1px solid ${tokens.borderStrong}`,
          borderRadius: '18px 18px 0 0',
          // A phone turned sideways is short, so the sheet may use all of it.
          '@media (max-height: 480px)': { maxHeight: 'calc(100dvh - 8px)' },
        },
      }}
    >
      {shown ? (
        <>
          <Box aria-hidden sx={{ flexShrink: 0, width: 36, height: 4, mt: 1, mx: 'auto', borderRadius: '2px', bgcolor: tokens.fieldBorder }} />
          <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 1, pl: 2, pr: 0.5, pt: 0.75, pb: 1, borderBottom: `1px solid ${tokens.border}` }}>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography noWrap sx={{ fontSize: 16, lineHeight: '22px', fontWeight: 600, color: tokens.textWhite }}>{shown.leadName || 'Notes'}</Typography>
              <Typography sx={{ fontSize: 13, lineHeight: '18px', color: NOTE_TONE.when }}>{notesLabel(shown.count.written)}</Typography>
            </Box>
            <Button variant="outlined" onClick={() => onOpenLead(shown.leadId)} sx={{ flexShrink: 0, minHeight: 44, textTransform: 'none' }}>Open lead</Button>
            <IconButton aria-label="Close notes" onClick={onClose} sx={{ flexShrink: 0, width: 44, height: 44 }}><CloseIcon /></IconButton>
          </Box>
          <LeadNotesList key={shown.leadId} info={shown} large />
        </>
      ) : null}
    </SwipeableDrawer>
  );
};

export default LeadNotesSheet;
