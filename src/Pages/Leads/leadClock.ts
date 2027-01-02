import { useEffect, useState } from 'react';

/** From the API, per lead on a list: when it came in, and when a person first attended to it. */
export type LeadClock = {
  from?: string | null;
  calledAt?: string | null;
  /** First call, note, stage move or WhatsApp by a person. */
  attendedAt?: string | null;
  /**
   * From an Excel or sheet import, or an older Meta lead pulled in later. `from` is when it was added here.
   * A whole list lands at once and is called over days, so these never show a response speed.
   */
  imported?: boolean;
};

export type LeadClockWords = {
  /** "Waiting", "Called in", or the whole message when there is no time to show. */
  label: string;
  value: string;
  tone: 'wait' | 'late' | 'done' | 'quiet';
  title: string;
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const IST = 'Asia/Kolkata';

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** 45 sec, 12 min, 3 h 20 min, 2 days: how long a first call took. */
export function spanText(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  if (sec < 60) return `${sec} sec`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return min % 60 ? `${h} h ${min % 60} min` : many(h, 'hour');
  return many(Math.floor(h / 24), 'day');
}

const two = (n: number) => String(n).padStart(2, '0');

/** The running clock: 00:12:05, or 3d 04:12:05 after the first day. */
export function timerText(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(sec / 86_400);
  const time = `${two(Math.floor((sec % 86_400) / 3600))}:${two(Math.floor((sec % 3600) / 60))}:${two(sec % 60)}`;
  return days ? `${days}d ${time}` : time;
}

/** 2 Jan 2027, 11:05 am. Midnight means only a day was known, so no time is shown. */
export function stampText(at?: string | null): string {
  const d = new Date(String(at || ''));
  if (!at || Number.isNaN(d.getTime())) return '';
  const day = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: IST });
  const time = clockTime(at);
  return time ? `${day}, ${time}` : day;
}

export function clockTime(at?: string | null): string {
  const d = new Date(String(at || ''));
  if (!at || Number.isNaN(d.getTime())) return '';
  // India is 5:30 ahead of UTC.
  if ((d.getTime() + 5.5 * HOUR) % DAY === 0) return '';
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: IST });
}

/** 27 Dec, 12:40 pm */
function shortStamp(at?: string | null): string {
  const day = new Date(String(at)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: IST });
  const time = clockTime(at);
  return time ? `${day}, ${time}` : day;
}

type ClockLead = { clock?: LeadClock | null; stage?: string; doNotCall?: boolean };

/** It came in by itself and nobody has attended to it yet, so the clock is running. */
export function isWaiting({ clock, stage, doNotCall }: ClockLead): boolean {
  return Boolean(clock?.from && !clock.imported && !clock.attendedAt && !doNotCall && (!stage || stage === 'new_lead' || stage === 'none'));
}

export function clockWords(lead: ClockLead, now = Date.now()): LeadClockWords | null {
  const { clock } = lead;
  const from = Date.parse(String(clock?.from || ''));
  if (!clock || Number.isNaN(from)) return null;
  const came = `${clock.imported ? 'Added in bulk' : 'Came in'} ${stampText(clock.from)}.`;
  if (clock.attendedAt) {
    const byCall = clock.calledAt === clock.attendedAt;
    const call = clock.calledAt ? `First call logged ${stampText(clock.calledAt)}.` : 'No call is logged.';
    const title = byCall ? `${came} ${call}` : `${came} First note or update ${stampText(clock.attendedAt)}. ${call}`;
    if (clock.imported) return { label: byCall ? 'Called' : 'Updated', value: shortStamp(clock.attendedAt), tone: 'done', title };
    const took = Date.parse(clock.attendedAt) - from;
    const word = byCall ? 'Called' : 'Attended';
    return took < 60_000
      ? { label: `${word} at once`, value: '', tone: 'done', title }
      : { label: `${word} in`, value: spanText(took), tone: 'done', title };
  }
  const none = `${came} Nobody has called or added a note yet.`;
  if (lead.doNotCall) return { label: 'Do not call', value: '', tone: 'quiet', title: none };
  const isNew = !lead.stage || lead.stage === 'new_lead' || lead.stage === 'none';
  if (clock.imported && isNew) return { label: 'Not called yet', value: '', tone: 'quiet', title: none };
  if (!isNew) return { label: 'No record', value: '', tone: 'quiet', title: `${came} It has moved past New, but no call or note is logged.` };
  const waited = now - from;
  return { label: 'Waiting', value: timerText(waited), tone: waited >= DAY ? 'late' : 'wait', title: none };
}

/** The words for one lead. While it waits, the clock moves every second. */
export function useLeadClock(lead: ClockLead): LeadClockWords | null {
  const [now, setNow] = useState(() => Date.now());
  const running = isWaiting(lead);
  useEffect(() => {
    if (!running) return undefined;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [running]);
  return clockWords(lead, now);
}
