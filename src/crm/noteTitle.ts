/** Notes the system writes read as what happened, not as "Note by". */
export function noteTitle(note: string | undefined, who: string): { title: string; detail?: string } {
  const text = String(note || '');
  if (text.startsWith('Lead created on desk ')) {
    const rest = text.replace(/^Lead created on desk by \S+?( \(assigned\))?(?=\.? |\.?$)\.? ?/, '').trim();
    return { title: `Lead added by ${who}`, detail: rest || undefined };
  }
  if (text.startsWith('Imported from ')) return { title: `Lead imported by ${who}`, detail: text };
  const first = text.match(/^Owner assigned to (.+) by working on it first$/);
  if (first) return { title: `Assigned to ${first[1]} automatically`, detail: 'First to work on a lead with no owner.' };
  const owner = text.match(/^Owner assigned to (.+?)(?: by \S+)?$/);
  if (owner) return { title: `${who} assigned the lead to ${owner[1]}` };
  if (/^Owner cleared/.test(text)) return { title: `${who} removed the owner` };
  return { title: `Note by ${who}`, detail: note };
}
