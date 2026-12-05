/** Short visitor note from a Meta / Google Sheet dump. Same as admin Leads. */

const HIDDEN_FORM_KEYS = new Set([
  'name',
  'phone',
  'email',
  'finder',
  'id',
  'ad_id',
  'adset_id',
  'campaign_id',
  'form_id',
  'created_time',
  'sheetRow',
  'sheet_row',
  'full_name',
  'rw_welcome',
  'rw_sync',
]);

export function formatAnswerValue(raw: unknown): string {
  if (raw == null || raw === '') return '';
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean).join(', ');
  if (typeof raw === 'object') return '';
  return String(raw)
    .replace(/_\/_/g, ' / ')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isHiddenFormKey(key: string): boolean {
  const k = String(key || '').trim().toLowerCase();
  if (HIDDEN_FORM_KEYS.has(k) || HIDDEN_FORM_KEYS.has(key)) return true;
  if (k.endsWith('_id') || k === 'id') return true;
  return false;
}

export function prettyPlatformLabel(raw: string): string {
  const v = String(raw || '').trim().toLowerCase();
  if (v === 'ig' || v === 'instagram') return 'Instagram';
  if (v === 'fb' || v === 'facebook') return 'Facebook';
  if (v === 'an' || v === 'audience_network') return 'Audience Network';
  return formatAnswerValue(raw);
}

export function looksLikeSheetDump(message: string): boolean {
  const text = String(message || '');
  if (/From Google Sheet/i.test(text)) return true;
  if (/ad_id:|campaign_id:|form_id:|adset_id:/i.test(text)) return true;
  return (text.match(/Sheet row \d+/g) || []).length > 1;
}

function uniqueSheetLines(message: string): string {
  const wanted = new Map<string, string>();
  for (const line of String(message || '').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const match = trimmed.match(/^([^:]+):\s*(.+)$/);
    if (!match) continue;
    const key = match[1].trim().toLowerCase();
    if (isHiddenFormKey(key) || /sheet row/i.test(key) || /google sheet/i.test(key)) continue;
    if (['campaign_name', 'platform'].includes(key) || key.includes('role')) {
      wanted.set(key, match[2].trim());
    }
  }
  const platform = prettyPlatformLabel(wanted.get('platform') || '');
  const roleRaw = formatAnswerValue(
    wanted.get('what_best_describes_your_role?') || wanted.get('role') || '',
  );
  const role = roleRaw ? roleRaw.charAt(0).toUpperCase() + roleRaw.slice(1) : '';
  const campaign = formatAnswerValue(wanted.get('campaign_name') || '');
  return [platform, role, campaign].filter(Boolean).join('. ');
}

export function visitorMessageText(message?: string): string {
  const text = String(message || '').trim();
  if (!text) return '';
  if (!looksLikeSheetDump(text)) return text;
  return uniqueSheetLines(text);
}
