import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box, ButtonBase, Skeleton, Typography } from '@mui/material';
import { useInfiniteQuery } from '@tanstack/react-query';
import { getLeadNotesPage, type LeadListNote, type LeadNoteCount } from '../../api/services';
import { NOTE_TONE, tokens } from '../../Theme/tokens';
import { noteDay, readNote, type NoteLine } from './leadNotes';

/** What the table already knows about one lead's notes. */
export type LeadNotesInfo = {
  leadId: string;
  leadName?: string;
  /** The newest few, newest first. The rest load when the list opens. */
  newest: LeadListNote[];
  count: LeadNoteCount;
};

export const notesLabel = (written: number) => (written ? `${written} note${written === 1 ? '' : 's'}` : 'No notes yet');

const When: React.FC<{ at?: string; dayOnly?: boolean }> = ({ at, dayOnly }) => {
  const { day, time, fresh } = noteDay(at);
  if (!day) return null;
  return (
    <Box component="time" dateTime={at} sx={{ ml: 'auto', flexShrink: 0, fontSize: 12, lineHeight: '18px', color: dayOnly ? NOTE_TONE.auto : NOTE_TONE.when }}>
      <Box component="span" sx={{ fontWeight: fresh && !dayOnly ? 600 : 400, color: fresh && !dayOnly ? NOTE_TONE.message : 'inherit' }}>{day}</Box>{dayOnly ? '' : `, ${time}`}
    </Box>
  );
};

/** What the person wrote. A very long note is cut, so it never hides the notes under it. */
const NoteText: React.FC<{ text: string; large: boolean }> = ({ text, large }) => {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const textRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const box = textRef.current;
    if (box && !open) setLong(box.scrollHeight - box.clientHeight > 4);
  }, [text, open]);

  return (
    <Box sx={{ mt: 0.5, width: 'fit-content', maxWidth: '100%', px: 1.5, py: large ? 1 : 0.75, borderRadius: '4px 12px 12px 12px', bgcolor: NOTE_TONE.bubble }}>
      <Typography
        ref={textRef}
        sx={{
          color: NOTE_TONE.message,
          fontSize: large ? 15 : 14,
          lineHeight: 1.5,
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
          ...(open ? null : { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 5, overflow: 'hidden' }),
        }}
      >
        {text}
      </Typography>
      {long ? (
        <ButtonBase
          aria-expanded={open}
          onClick={() => setOpen((now) => !now)}
          sx={{ mt: 0.25, minHeight: large ? 44 : 26, pr: 1, fontSize: large ? 14 : 13, fontWeight: 600, color: NOTE_TONE.person, borderRadius: '4px', '&:hover': { textDecoration: 'underline' } }}
        >
          {open ? 'Show less' : 'Show more'}
        </ButtonBase>
      ) : null}
    </Box>
  );
};

/** One stop on the timeline: a person's note in a bubble, or a quiet line for what the system did. */
const TimelineItem: React.FC<{ line: NoteLine; latest: boolean; last: boolean; large: boolean }> = ({ line, latest, last, large }) => (
  <Box
    component="li"
    sx={{
      position: 'relative',
      pl: '26px',
      pb: last ? 0 : large ? 2 : 1.5,
      // The rail runs from this dot to the next one, and stops at the oldest.
      '&::before': last ? undefined : { content: '""', position: 'absolute', left: '6px', top: '18px', bottom: '-2px', width: '1.5px', bgcolor: tokens.borderStrong },
      '&::after': {
        content: '""',
        position: 'absolute',
        top: '4px',
        left: '2px',
        width: 10,
        height: 10,
        borderRadius: '50%',
        boxSizing: 'border-box',
        ...(line.auto
          ? { border: `1.5px solid ${tokens.fieldBorderHover}`, bgcolor: tokens.menu }
          : { bgcolor: NOTE_TONE.dot, boxShadow: latest ? `0 0 0 4px ${NOTE_TONE.halo}` : 'none' }),
      },
    }}
  >
    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1.5 }}>
      <Typography
        sx={{
          minWidth: 0,
          fontSize: line.auto ? 12.5 : 13,
          lineHeight: '18px',
          fontWeight: line.auto ? 400 : 600,
          color: line.auto ? NOTE_TONE.auto : NOTE_TONE.person,
          overflowWrap: 'anywhere',
        }}
      >
        {line.auto ? line.text : line.who}
      </Typography>
      <When at={line.at} dayOnly={line.auto} />
    </Box>
    {line.auto ? (
      line.detail ? (
        <Typography sx={{ mt: 0.25, fontSize: 12, lineHeight: 1.45, color: NOTE_TONE.auto, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          {line.detail}
        </Typography>
      ) : null
    ) : (
      <NoteText text={line.text} large={large} />
    )}
  </Box>
);

const Waiting: React.FC<{ rows: number }> = ({ rows }) => (
  <Box role="status" aria-label="Loading older notes" sx={{ pl: '26px', pt: 1.5 }}>
    {Array.from({ length: rows }, (_, index) => (
      <Box key={index} sx={{ pb: 1.5 }}>
        <Skeleton variant="text" width={110} sx={{ fontSize: 13 }} />
        <Skeleton variant="rounded" width={index % 2 ? '55%' : '80%'} height={34} sx={{ mt: 0.5, borderRadius: '4px 12px 12px 12px' }} />
      </Box>
    ))}
  </Box>
);

type Props = {
  info: LeadNotesInfo;
  /** Bigger text and tap areas, for the phone sheet. */
  large?: boolean;
  maxHeight?: string;
  /** Called when the list grows, so the box around it can keep its place. */
  onResize?: () => void;
};

/** Every note of one lead, newest first. Shows the newest at once and brings older ones in as you scroll. */
const LeadNotesList: React.FC<Props> = ({ info, large = false, maxHeight, onResize }) => {
  const { leadId, newest, count } = info;
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [more, setMore] = useState(false);

  const { data, isPending, isError, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage, refetch } = useInfiniteQuery({
    queryKey: ['leads', 'notes', 'all', leadId],
    queryFn: ({ pageParam }) => getLeadNotesPage(leadId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const seen = pages.reduce((sum, page) => sum + page.notes.length, 0);
      return last.notes.length && seen < last.total ? seen : undefined;
    },
    enabled: count.total > newest.length,
    staleTime: 30_000,
    retry: 1,
  });

  const lines = useMemo(() => {
    // A note added while someone reads shifts the pages, so the same note could arrive twice.
    const seen = new Set<string>();
    return (data ? data.pages.flatMap((page) => page.notes) : newest)
      .filter((note) => !seen.has(note._id) && Boolean(seen.add(note._id)))
      .map(readNote);
  }, [data, newest]);
  const left = Math.max(0, count.total - lines.length);
  const failed = data ? isFetchNextPageError : isError;
  const waiting = !failed && left > 0 && (data ? isFetchingNextPage : isPending);
  const latestId = lines.find((line) => !line.auto)?.id;

  const look = useCallback(() => {
    const box = scrollRef.current;
    if (!box) return;
    const below = box.scrollHeight - box.scrollTop - box.clientHeight;
    setMore(below > 8);
    if (below < 240 && hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage({ cancelRefetch: false });
  }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage]);

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return undefined;
    const watch = new ResizeObserver(() => { look(); onResize?.(); });
    watch.observe(content);
    return () => watch.disconnect();
  }, [look, onResize]);

  return (
    <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', minHeight: 0, flex: '1 1 auto' }}>
      <Box ref={scrollRef} onScroll={look} sx={{ maxHeight, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' }}>
        <Box ref={contentRef} sx={{ px: 2, pt: 1.75, pb: large ? 'calc(20px + env(safe-area-inset-bottom))' : 1.75 }}>
          <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {lines.map((line, index) => (
              <TimelineItem key={line.id} line={line} latest={line.id === latestId} last={index === lines.length - 1 && !waiting} large={large} />
            ))}
          </Box>
          {waiting ? <Waiting rows={Math.min(left, data ? 2 : 5)} /> : null}
          {failed ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: '26px', pt: 1.5, fontSize: 13, color: NOTE_TONE.when }}>
              Older notes did not load.
              <ButtonBase
                onClick={() => void (data ? fetchNextPage() : refetch())}
                sx={{ minHeight: large ? 44 : 26, px: 0.5, fontSize: 13, fontWeight: 600, color: NOTE_TONE.person, borderRadius: '4px', '&:hover': { textDecoration: 'underline' } }}
              >
                Try again
              </ButtonBase>
            </Box>
          ) : null}
        </Box>
      </Box>
      {/* Says there is more below, also where the scrollbar is hidden. */}
      <Box aria-hidden sx={{ position: 'absolute', left: 0, right: 12, bottom: 0, height: 40, pointerEvents: 'none', opacity: more ? 1 : 0, transition: 'opacity 150ms ease-out', background: `linear-gradient(to bottom, transparent, ${tokens.menu})` }} />
    </Box>
  );
};

export default LeadNotesList;
