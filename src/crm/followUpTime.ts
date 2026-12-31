import { clockText, dayKey, plural } from './crmWork';

const dayStart = (ymd: string) => Date.parse(`${ymd}T00:00:00+05:30`);

/**
 * A planned follow-up in words for My Day: when it was due, and how late it is now.
 * Midnight means only a day was picked, so it has no clock time and is not late on that day.
 */
export function plannedTime(at: string, now = Date.now()): { time: string; late: string } {
  const due = Date.parse(at);
  const day = dayKey(due);
  const anyTime = due === dayStart(day);
  const daysLate = Math.round((dayStart(dayKey(now)) - dayStart(day)) / 864e5);
  if (daysLate > 0) {
    const date = new Date(due).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
    return { time: anyTime ? date : `${date}, ${clockText(at)}`, late: `${plural(daysLate, 'day')} late` };
  }
  if (anyTime) return { time: 'Any time', late: '' };
  const minutes = Math.floor((now - due) / 60_000);
  if (minutes < 1) return { time: clockText(at), late: '' };
  return {
    time: clockText(at),
    late: `Late by ${minutes < 60 ? `${minutes} min` : plural(Math.floor(minutes / 60), 'hour')}`,
  };
}
