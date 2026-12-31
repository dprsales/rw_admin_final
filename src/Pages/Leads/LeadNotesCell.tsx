import React, { useCallback, useMemo, useRef, useState } from 'react';
import type { Instance } from '@popperjs/core';
import { Box, Skeleton, Tooltip, Typography } from '@mui/material';
import type { LeadListNote, LeadNoteCount } from '../../api/services';
import { NOTE_TONE, tokens } from '../../Theme/tokens';
import LeadNotesList, { notesLabel, type LeadNotesInfo } from './LeadNotesList';
import { noteDay, readNote } from './leadNotes';

const isTouch = () => window.matchMedia('(hover: none)').matches;
const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

type Props = {
  leadId: string;
  leadName?: string;
  /** The newest few, newest first. */
  notes?: LeadListNote[];
  count?: LeadNoteCount;
  state: 'loading' | 'failed' | 'ready';
  /** A finger tap: phones have no hover, so the page opens its notes sheet. */
  onTap: (info: LeadNotesInfo) => void;
};

/** The latest note and who wrote it. Hover shows every note of the lead as a timeline. */
const LeadNotesCell: React.FC<Props> = ({ leadId, leadName, notes, count, state, onTap }) => {
  const [open, setOpen] = useState(false);
  const popperRef = useRef<Instance | null>(null);
  const keepInPlace = useCallback(() => { void popperRef.current?.update(); }, []);
  const lines = useMemo(() => (notes || []).map(readNote), [notes]);

  if (!lines.length) {
    return (
      <Box sx={{ px: 1.5, width: 260 }}>
        {state === 'loading' ? (
          <Skeleton variant="text" width={150} sx={{ fontSize: 13 }} />
        ) : (
          <Typography variant="caption" color="text.secondary">{state === 'failed' ? 'Not loaded' : '-'}</Typography>
        )}
      </Box>
    );
  }

  // What a person wrote matters more than a newer "assigned to" line.
  const latest = lines.find((line) => !line.auto) || lines[0];
  const { day } = noteDay(latest.at);
  const written = count?.written || 0;
  const info: LeadNotesInfo = { leadId, leadName, newest: notes || [], count: count || { total: lines.length, written } };
  const touch = isTouch();

  return (
    <Tooltip
      arrow
      open={open}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      // A short wait, so moving the mouse down the list does not flash a box on every row.
      enterDelay={200}
      enterNextDelay={200}
      leaveDelay={120}
      disableTouchListener
      disableHoverListener={touch}
      disableFocusListener={touch}
      // Beside the note, never over the notes below it, so people can keep moving down the column.
      placement="right-start"
      slotProps={{
        popper: {
          popperRef,
          modifiers: [
            { name: 'flip', options: { fallbackPlacements: ['left-start'] } },
            { name: 'preventOverflow', options: { padding: 12, altAxis: true } },
          ],
        },
        tooltip: {
          sx: {
            p: 0,
            width: 440,
            maxWidth: 'calc(100vw - 32px)',
            overflow: 'hidden',
            bgcolor: tokens.menu,
            border: `1px solid ${tokens.borderStrong}`,
            borderRadius: '14px',
            boxShadow: tokens.shadowStrong,
            fontWeight: 400,
          },
        },
        arrow: { sx: { color: tokens.menu, '&::before': { border: `1px solid ${tokens.borderStrong}` } } },
      }}
      title={
        // Clicks inside the box must not open the lead behind it.
        <Box onClick={(event) => event.stopPropagation()} sx={{ cursor: 'default' }}>
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1.5, px: 2, pt: 1.5, pb: 1.25, borderBottom: `1px solid ${tokens.border}` }}>
            <Typography noWrap sx={{ minWidth: 0, fontSize: 15, fontWeight: 600, color: tokens.textWhite }}>{leadName || 'Notes'}</Typography>
            <Typography sx={{ ml: 'auto', flexShrink: 0, fontSize: 13, color: NOTE_TONE.when }}>{notesLabel(written)}</Typography>
          </Box>
          <LeadNotesList info={info} maxHeight="min(64vh, 560px)" onResize={keepInPlace} />
        </Box>
      }
    >
      <Box
        tabIndex={0}
        // A mouse click opens the lead. Without this, closing the lead leaves this note outlined with its box open.
        onMouseDown={(event) => event.preventDefault()}
        onClick={(event) => {
          // A finger on a touch-screen laptop counts as a tap too.
          if (!isTouch() && (event.nativeEvent as PointerEvent).pointerType !== 'touch') { setOpen(false); return; }
          event.stopPropagation();
          setOpen(false);
          onTap(info);
        }}
        // Fills the cell, so a tap near the edge still opens the notes and not the lead.
        sx={{ width: 260, px: 1.5, py: 1, transition: 'background-color 150ms ease-out', bgcolor: open ? tokens.overlay : 'transparent' }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography noWrap sx={{ minWidth: 0, fontSize: 13, lineHeight: '20px', color: latest.auto ? NOTE_TONE.auto : NOTE_TONE.message }}>
            {oneLine(latest.text)}
          </Typography>
          {written > 1 ? (
            <Box component="span" aria-label={`${written} notes`} sx={{ ml: 'auto', flexShrink: 0, minWidth: 20, px: 0.75, borderRadius: '10px', bgcolor: tokens.overlayStrong, color: tokens.text, fontSize: 11, fontWeight: 600, lineHeight: '18px', textAlign: 'center' }}>
              {written}
            </Box>
          ) : null}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, fontSize: 12, lineHeight: '18px', color: latest.auto ? NOTE_TONE.auto : NOTE_TONE.when, whiteSpace: 'nowrap' }}>
          {latest.auto ? null : (
            <>
              <Box component="span" sx={{ flexShrink: 0, width: 6, height: 6, borderRadius: '50%', bgcolor: NOTE_TONE.dot }} />
              <Box component="span" sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', color: NOTE_TONE.person }}>{latest.who}</Box>
            </>
          )}
          <Box component="span" sx={{ flexShrink: 0 }}>{latest.auto || !day ? day : `· ${day}`}</Box>
        </Box>
      </Box>
    </Tooltip>
  );
};

export default LeadNotesCell;
