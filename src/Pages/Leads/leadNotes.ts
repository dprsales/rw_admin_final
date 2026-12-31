import dayjs from 'dayjs';
import type { LeadListNote } from '../../api/services';
import { noteTitle } from '../../crm/noteTitle';

/** One line of the notes timeline. `auto` = the system wrote it (assigned, imported), not a person. */
export type NoteLine = { id: string; at?: string; who: string; auto: boolean; text: string; detail?: string };

export function readNote(item: LeadListNote): NoteLine {
  const raw = item.note.trim();
  const who = item.authorName?.trim() || 'Team';
  const line = (auto: boolean, text: string, detail?: string): NoteLine => ({
    id: item._id, at: item.createdAt, who, auto, text, detail,
  });

  if (raw.startsWith('AI call · ')) {
    // What was said comes first, then how the call went.
    const facts = raw.split('\n').slice(1);
    const said = facts.filter((row) => row.startsWith('Summary: ')).map((row) => row.slice(9));
    const rest = facts.filter((row) => !row.startsWith('Summary: '));
    return line(false, [...said, ...rest].join('\n').trim() || raw);
  }
  const handed = raw.match(/^Handed to sales: (.+?), by [^\n]*(?:\nHandover note: ([\s\S]+))?$/);
  if (handed) {
    return handed[2] ? line(false, `Handed to ${handed[1]}: ${handed[2]}`) : line(true, `${who} handed the lead to ${handed[1]}`);
  }
  if (raw === 'Brief edited.') return line(true, `${who} edited the brief`);
  if (/^New .+ brief received\./.test(raw)) return line(true, raw);
  const sent = raw.match(/^WhatsApp sent · (.+?) · /);
  if (sent) return line(true, `${who} sent a WhatsApp: ${sent[1]}`);

  // The rest of the automatic lines read the same as on the CRM timeline.
  const told = noteTitle(raw, who);
  if (told.title === `Note by ${who}`) return line(false, raw);
  return line(true, told.title, raw.startsWith('Owner ') ? undefined : told.detail);
}

/** "Today", "Yesterday", "28 Dec", or "28 Dec 2025" for another year. */
export function noteDay(at?: string): { day: string; time: string; fresh: boolean } {
  const date = dayjs(at);
  if (!at || !date.isValid()) return { day: '', time: '', fresh: false };
  const now = dayjs();
  const today = date.isSame(now, 'day');
  const yesterday = date.isSame(now.subtract(1, 'day'), 'day');
  return {
    day: today ? 'Today' : yesterday ? 'Yesterday' : date.format(date.isSame(now, 'year') ? 'D MMM' : 'D MMM YYYY'),
    time: date.format('h:mm A'),
    fresh: today || yesterday,
  };
}
