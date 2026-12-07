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
  'fullname',
  'client name',
  'clientname',
  'phone number',
  'phonenumber',
  'whatsapp number',
  'whatsappnumber',
  'display name',
  'displayname',
  'email address',
  'emailaddress',
  'rw_welcome',
  'rw_sync',
  'is_organic',
  'priority',
]);

const HIDDEN_FORM_COMPACT = new Set(
  [...HIDDEN_FORM_KEYS].map((k) => k.replace(/[^a-z0-9]+/g, '')),
);

export function decodeSheetText(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&gt;/gi, '>')
    .replace(/&lt;/gi, '<')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ');
}

export function formatAnswerValue(raw: unknown): string {
  if (raw == null || raw === '') return '';
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean).join(', ');
  if (typeof raw === 'object') return '';
  return decodeSheetText(raw)
    .replace(/_\/_/g, ' / ')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isHiddenFormKey(key: string): boolean {
  const k = String(key || '').trim().toLowerCase();
  const compact = k.replace(/[^a-z0-9]+/g, '');
  if (HIDDEN_FORM_KEYS.has(k) || HIDDEN_FORM_KEYS.has(key) || HIDDEN_FORM_COMPACT.has(compact)) {
    return true;
  }
  if (compact.includes('reference') || compact.includes('client')) return false;
  if (compact === 'metaleadid') return true;
  if (compact.includes('facebook') && compact.endsWith('id')) return true;
  if (k.endsWith('_id') || k === 'id') return true;
  return false;
}

export function looksLikePrivyrLeadDump(text: string): boolean {
  const t = String(text || '');
  if (/What Is The Purpose Of This Purchase/i.test(t)) return true;
  if (/Lead via/i.test(t) && (t.match(/:\s/g) || []).length >= 3) return true;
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
    if (
      ['campaign_name', 'form_name', 'facebook form', 'platform'].includes(key) ||
      key.includes('role')
    ) {
      wanted.set(key, match[2].trim());
    }
  }
  const platform = prettyPlatformLabel(wanted.get('platform') || '');
  const roleRaw = formatAnswerValue(
    wanted.get('what_best_describes_your_role?') || wanted.get('role') || '',
  );
  const role = roleRaw ? roleRaw.charAt(0).toUpperCase() + roleRaw.slice(1) : '';
  const campaign = formatAnswerValue(
    wanted.get('form_name') || wanted.get('facebook form') || wanted.get('campaign_name') || '',
  );
  return [platform, role, campaign].filter(Boolean).join('. ');
}

export function visitorMessageText(message?: string): string {
  const text = String(message || '').trim();
  if (!text) return '';
  if (!looksLikeSheetDump(text)) return text;
  return uniqueSheetLines(text);
}

const FORM_LABELS: Record<string, string> = {
  campaign_name: 'Ad campaign',
  ad_name: 'Ad',
  adset_name: 'Ad set',
  form_name: 'Campaign',
  platform: 'Platform',
  'what_best_describes_your_role?': 'Role',
  role: 'Role',
  'which_stage_is_your_business_currently_in?': 'Business stage',
  'what_is_your_primary_goal_over_the_next_6–12_months?_': 'Primary goal',
  'when_are_you_planning_to_invest_in_solving_this_challenge?_': 'Investment timeline',
  notes: 'Notes',
  'Assigned Team Member': 'Assigned team member',
  'Facebook Page': 'Facebook page',
  'Facebook Campaign': 'Ad campaign',
  'Facebook Ad Set': 'Facebook ad set',
  'Facebook Ad': 'Facebook ad',
  'Facebook Form': 'Campaign',
  'Date Created': 'Date created',
  'Client Reference ID': 'Client reference',
  'Follow Up': 'Follow up',
  Groups: 'Groups',
  'Last Activity': 'Last activity',
  'Total Activities': 'Total activities',
  'First Response (mins)': 'First response (mins)',
  Budget: 'Budget',
  Tags: 'Tags',
  Source: 'Source',
  'What Is The Purpose Of This Purchase?': 'Purpose',
  'Which Residence Size Are You Interested In?': 'Residence size',
  'When Are You Planning To Buy?': 'Buy timeline',
  'Would You Like A Private Site Visit?': 'Site visit',
  'What’S The Best Time To Call You?': 'Best time to call',
  "What's The Best Time To Call You?": 'Best time to call',
  'What Best Describes Your Role?': 'Role',
  'Which Stage Is Your Business Currently In?': 'Business stage',
  'What Is Your Primary Goal Over The Next 6–12 Months?': 'Primary goal',
  'When Are You Planning To Invest In Solving This Challenge?': 'Investment timeline',
};

export function humanFormAnswerLabel(key: string): string {
  if (FORM_LABELS[key]) return FORM_LABELS[key];
  const lower = String(key || '').trim().toLowerCase();
  for (const [labelKey, label] of Object.entries(FORM_LABELS)) {
    if (labelKey.toLowerCase() === lower) return label;
  }
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .replace(/\?/g, '')
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim();
}

export function visibleFormAnswers(
  answers?: Record<string, unknown>,
): { key: string; label: string; value: string }[] {
  return Object.entries(answers || {})
    .filter(([key, value]) => {
      if (isHiddenFormKey(key)) return false;
      const k = key.toLowerCase();
      if (k === 'notes' || k === 'note' || k === 'message' || k === 'comments') {
        const raw = String(value || '').trim();
        if (!raw || looksLikePrivyrLeadDump(raw)) return false;
        return true;
      }
      return Boolean(formatAnswerValue(value));
    })
    .map(([key, value]) => {
      const k = key.toLowerCase();
      let display = formatAnswerValue(value);
      if (k === 'platform') display = prettyPlatformLabel(String(value));
      if (k === 'notes' || k === 'note' || k === 'message' || k === 'comments') {
        display = String(value || '').trim();
      }
      return { key, label: humanFormAnswerLabel(key), value: display };
    });
}
