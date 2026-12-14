/** Parse Privyr CSV or Meta / Google Sheet realty export into desk import rows. */

import * as XLSX from 'xlsx';
import type { StaffLeadImportRow } from '../api/services';
import { formatAnswerValue, visitorMessageText } from './sheetLeadNote';

export type DeskImportKind = 'privyr' | 'meta';

export type DeskImportPreviewRow = StaffLeadImportRow & {
  line: number;
  status: 'ready' | 'bad';
  reason?: string;
  ownerLabel?: string;
  importKind: DeskImportKind;
};

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === ',') {
      row.push(field);
      field = '';
      continue;
    }
    if (ch === '\n' || (ch === '\r' && next === '\n')) {
      row.push(field);
      field = '';
      if (row.some((cell) => String(cell).trim() !== '')) rows.push(row);
      row = [];
      if (ch === '\r' && next === '\n') i += 1;
      continue;
    }
    if (ch === '\r') {
      row.push(field);
      field = '';
      if (row.some((cell) => String(cell).trim() !== '')) rows.push(row);
      row = [];
      continue;
    }
    field += ch;
  }
  row.push(field);
  if (row.some((cell) => String(cell).trim() !== '')) rows.push(row);
  return rows;
}

function normHeader(value: string): string {
  return String(value || '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function digitsPhone(value: string): string {
  const raw = String(value || '').trim();
  if (/e\+/i.test(raw)) {
    const n = Number(raw);
    if (Number.isFinite(n)) {
      const fromSci = String(Math.round(Math.abs(n))).replace(/\D/g, '');
      if (fromSci.length === 10) return fromSci;
      if (fromSci.length === 12 && fromSci.startsWith('91')) return fromSci.slice(-10);
      if (fromSci.length === 11 && fromSci.startsWith('0')) return fromSci.slice(-10);
      if (fromSci.length > 10) return fromSci.slice(-10);
      return fromSci;
    }
  }
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return digits;
  // Accept Indian numbers as 91XXXXXXXXXX / 0XXXXXXXXXX / +91 …
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(-10);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(-10);
  if (digits.length > 10) return digits.slice(-10);
  return digits;
}

function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function looksLikePersonName(value: string): boolean {
  const s = String(value || '').trim();
  if (!s || s === '-' || looksLikeEmail(s)) return false;
  if (digitsPhone(s).length === 10 && s.replace(/\D/g, '').length >= 10) return false;
  const letters = (s.match(/\p{L}/gu) || []).length;
  return letters >= 2;
}

/** Meta form sometimes dumps email/name/phone into the wrong columns. */
function healIdentity(name: string, phone: string, email: string): {
  name: string;
  phone: string;
  email: string;
} {
  const n = String(name || '').trim();
  const p = String(phone || '').trim();
  const e = String(email || '').trim();
  if (looksLikeEmail(n) && looksLikePersonName(p) && digitsPhone(e).length === 10) {
    return { name: p, phone: e, email: n };
  }
  if (digitsPhone(n).length === 10 && looksLikePersonName(p)) {
    return { name: p, phone: n, email: looksLikeEmail(e) ? e : '' };
  }
  if (looksLikePersonName(n) && looksLikeEmail(p) && digitsPhone(e).length === 10) {
    return { name: n, phone: e, email: p };
  }
  return { name: n, phone: p, email: e };
}

function rowLooksLikeHeaders(cells: string[]): boolean {
  const headers = cells.map(normHeader);
  const set = new Set(headers.filter(Boolean));
  const hasPhone = set.has('phonenumber') || set.has('phone') || set.has('whatsappnumber') || set.has('mobile');
  if (set.has('fullname') && hasPhone) return true;
  if (set.has('clientname') && hasPhone) return true;
  if ((set.has('name') || set.has('displayname')) && hasPhone) return true;
  if (set.has('assignedteammember') || set.has('facebookcampaign')) return true;
  if (
    set.has('campaignname') &&
    (set.has('adid') || set.has('formid') || set.has('platform'))
  ) {
    return true;
  }
  if (headers.some((h) => h.includes('whatbestdescribesyourrole'))) return true;
  return false;
}

function sliceFromHeaderRow(matrix: string[][]): string[][] {
  const idx = matrix.findIndex(rowLooksLikeHeaders);
  if (idx < 0) return matrix;
  return matrix.slice(idx);
}

/** Team-side notes column. Goes to Team Notes, never to the person's answers. */
const TEAM_NOTE_HEADERS = new Set(['notes', 'note']);

function collectFormAnswers(rawHeaders: string[], cells: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  rawHeaders.forEach((header, i) => {
    if (!header) return;
    if (TEAM_NOTE_HEADERS.has(normHeader(header))) return;
    const val = String(cells[i] ?? '').trim();
    if (!val || val === '-') return;
    out[header] = val.slice(0, 4000);
  });
  return out;
}

const NOTE_LINE_SKIP = new Set([
  'campaign',
  'adset',
  'ad',
  'fullname',
  'email',
  'phonenumber',
  'phone',
  'name',
  'clientname',
  'whatsappnumber',
]);

function parseNoteAnswers(notes: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of String(notes || '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed === '-') continue;
    const match = trimmed.match(/^([^:]{3,120}):\s*(.+)$/);
    if (!match) continue;
    const key = match[1].trim().replace(/[\u2018\u2019\u201A`]/g, "'");
    const val = match[2].trim();
    if (!val || val === '-') continue;
    if (NOTE_LINE_SKIP.has(normHeader(key))) continue;
    out[key] = (formatAnswerValue(val) || val).slice(0, 4000);
  }
  return out;
}

/** Lines of a Privyr notes cell that are not form answers: the team's own notes. */
function privyrTeamNoteLines(notes: string): string[] {
  return String(notes || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => {
      if (!line || line === '-') return false;
      const match = line.match(/^([^:]{3,120}):\s*(.+)$/);
      return !match;
    });
}

/** Short visitor line for the Leads table: their answers, then the campaign. */
function privyrVisitorMessage(campaign: string, parsed: Record<string, string>): string {
  const qa = Object.values(parsed)
    .map((value) => formatAnswerValue(value))
    .filter(Boolean);
  return [...qa, campaign && campaign !== '-' ? campaign : '']
    .filter(Boolean)
    .join('. ')
    .slice(0, 4000);
}

function mapCrmSource(raw: string): string {
  const s = String(raw || '').toLowerCase();
  if (/facebook|instagram|meta|fb\b|^ig$/.test(s)) return 'meta';
  if (/google/.test(s)) return 'google';
  if (/whatsapp/.test(s)) return 'whatsapp';
  if (/website|web/.test(s)) return 'website';
  if (/referral|refer/.test(s)) return 'referral';
  if (/partner|channel/.test(s)) return 'channel_partner';
  if (/walk/.test(s)) return 'walk_in';
  if (/housing/.test(s)) return 'housing';
  if (!s || s === '-') return 'manual';
  return 'other';
}

function parsePrivyrDate(raw: string): string | undefined {
  const s = String(raw || '').trim();
  if (!s || s === '-') return undefined;
  const m = s.match(
    /^(\d{4})-(\d{2})-(\d{2})\s*[-–]?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?/,
  );
  if (m) {
    const iso = `${m[1]}-${m[2]}-${m[3]}T${String(m[4]).padStart(2, '0')}:${m[5]}:${m[6] || '00'}`;
    const d = new Date(iso);
    if (!isNaN(d.getTime())) return d.toISOString();
  }
  const d2 = new Date(s);
  if (!isNaN(d2.getTime())) return d2.toISOString();
  return undefined;
}

function isDeadFlag(raw: string): boolean {
  const s = String(raw || '')
    .trim()
    .toLowerCase();
  if (!s || s === '-' || s === 'no' || s === 'false' || s === '0') return false;
  return /^(yes|true|1|dead|y)$/.test(s) || s.includes('dead');
}

function ownerEmailFromCell(raw: string): { email?: string; label: string } {
  const s = String(raw || '').trim();
  if (!s || s === '-') return { label: '' };
  const m = s.match(/\(([^\s@]+@[^\s)]+)\)/);
  if (m) return { email: m[1].toLowerCase(), label: s };
  if (s.includes('@')) return { email: s.toLowerCase(), label: s };
  return { label: s };
}

function guessProjectName(campaign: string, notes: string): string | undefined {
  const blob = `${campaign}\n${notes}`;
  const m = blob.match(/(?:campaign|project)\s*[:\-]\s*([^\n@]{3,80})/i);
  if (m?.[1]) return m[1].trim().slice(0, 120);
  if (campaign && campaign !== '-') return campaign.trim().slice(0, 120);
  return undefined;
}

function headerIndex(headers: string[], aliases: string[]): number {
  for (const alias of aliases) {
    const i = headers.indexOf(alias);
    if (i >= 0) return i;
  }
  return -1;
}

export function detectDeskImportKind(headers: string[]): DeskImportKind {
  const set = new Set(headers);
  const metaish =
    set.has('fullname') ||
    (set.has('campaignname') &&
      (set.has('adid') || set.has('formid') || set.has('platform'))) ||
    headers.some((h) => h.includes('whatbestdescribesyourrole')) ||
    (set.has('adname') && set.has('formname'));
  if (metaish) return 'meta';
  return 'privyr';
}

function mapPrivyrRows(matrix: string[][]): DeskImportPreviewRow[] {
  if (matrix.length < 2) return [];
  const rawHeaders = matrix[0].map((h) => String(h || '').replace(/^\uFEFF/, '').trim());
  const headers = rawHeaders.map(normHeader);
  const idx = (aliases: string[]) => headerIndex(headers, aliases);

  const iName = idx(['clientname', 'name', 'displayname']);
  const iFirst = idx(['firstname', 'first']);
  const iLast = idx(['lastname', 'last']);
  const iDisplay = idx(['displayname']);
  const iPhone = idx(['phonenumber', 'phone', 'mobile']);
  const iWhatsapp = idx(['whatsappnumber', 'whatsapp']);
  const iEmail = idx(['email', 'emailaddress', 'mail']);
  const iNotes = idx(['notes', 'note']);
  const iOwner = idx(['assignedteammember', 'owner', 'assignedto']);
  const iSource = idx(['source']);
  const iCampaign = idx(['facebookcampaign', 'campaign', 'campaignname']);
  const iDate = idx(['datecreated', 'createdat', 'date']);
  const iRef = idx(['clientreferenceid', 'referenceid']);
  const iMetaLead = idx(['metaleadid']);
  const iDead = idx(['dead']);
  const iTags = idx(['tags', 'tag', 'labels', 'groups']);
  const iFollow = idx(['followup']);
  const iForm = idx(['facebookform', 'formname', 'form']);

  const out: DeskImportPreviewRow[] = [];
  for (let r = 1; r < matrix.length; r++) {
    const cells = matrix[r];
    const get = (i: number) => (i >= 0 ? String(cells[i] ?? '').trim() : '');
    const combinedName = [get(iFirst), get(iLast)].filter((s) => s && s !== '-').join(' ').trim();
    const healed = healIdentity(
      get(iName) || combinedName || get(iDisplay),
      get(iPhone) || get(iWhatsapp),
      get(iEmail),
    );
    const name = looksLikePersonName(healed.name)
      ? healed.name
      : looksLikePersonName(combinedName)
        ? combinedName
        : looksLikePersonName(get(iDisplay))
          ? get(iDisplay)
          : healed.name;
    const phone = digitsPhone(healed.phone) || digitsPhone(get(iWhatsapp));
    const email = healed.email;
    const notes = get(iNotes);
    const campaign = get(iCampaign);
    const formName = get(iForm);
    const source = get(iSource);
    const ownerCell = ownerEmailFromCell(get(iOwner));
    const dead = isDeadFlag(get(iDead));
    const tags = get(iTags);
    const followUp = get(iFollow);
    const parsedNotes = parseNoteAnswers(notes);
    const formAnswers = {
      ...collectFormAnswers(rawHeaders, cells),
      ...parsedNotes,
    };
    const teamNote = [
      ...privyrTeamNoteLines(notes),
      tags && tags !== '-' ? `Tags: ${tags}` : '',
      followUp && followUp !== '-' ? `Follow up: ${followUp}` : '',
    ]
      .filter(Boolean)
      .join('\n')
      .slice(0, 4000);
    const projectName = guessProjectName(campaign, notes);
    const createdAt = parsePrivyrDate(get(iDate));
    const metaLead = get(iMetaLead);
    const importRef =
      metaLead && metaLead !== '-'
        ? metaLead
        : get(iRef) && get(iRef) !== '-'
          ? get(iRef)
          : '';
    const campaignLabel =
      formName && formName !== '-' ? formName : campaign && campaign !== '-' ? campaign : '';
    const message = privyrVisitorMessage(campaignLabel, parsedNotes);

    const row: DeskImportPreviewRow = {
      line: r + 1,
      importKind: 'privyr',
      name: name === '-' ? '' : name.slice(0, 120),
      phoneNumber: phone,
      ...(email && email.includes('@') ? { email: email.toLowerCase() } : {}),
      ...(message ? { message } : {}),
      ...(projectName ? { projectName } : {}),
      pageSource: (campaignLabel || source || 'Privyr import').slice(0, 120),
      crmSource: mapCrmSource(source || campaign),
      stage: dead ? 'lost' : 'new_lead',
      temperature: 'cold',
      ...(ownerCell.email ? { ownerEmail: ownerCell.email } : {}),
      ownerLabel: ownerCell.label,
      ...(importRef && importRef !== '-' ? { importRef: importRef.slice(0, 120) } : {}),
      ...(createdAt ? { createdAt } : {}),
      formAnswers,
      ...(teamNote ? { teamNote } : {}),
      status: 'ready',
    };

    if (!row.name && row.phoneNumber.length !== 10) {
      continue;
    }
    if (!row.name || row.phoneNumber.length !== 10) {
      row.status = 'bad';
      row.reason = !row.name ? 'Missing name' : 'Phone needs 10 digits';
    }
    out.push(row);
  }
  return out;
}

function mapMetaSheetRows(matrix: string[][]): DeskImportPreviewRow[] {
  if (matrix.length < 2) return [];
  const rawHeaders = matrix[0].map((h) => String(h || '').replace(/^\uFEFF/, '').trim());
  const headers = rawHeaders.map(normHeader);
  const idx = (aliases: string[]) => headerIndex(headers, aliases);

  const iName = idx(['fullname', 'name', 'clientname', 'displayname']);
  const iFirst = idx(['firstname', 'first']);
  const iLast = idx(['lastname', 'last']);
  const iPhone = idx(['phonenumber', 'phone', 'mobile', 'whatsappnumber']);
  const iEmail = idx(['email', 'emailaddress', 'mail']);
  const iCampaign = idx(['campaignname', 'campaign', 'facebookcampaign']);
  const iForm = idx(['formname', 'facebookform', 'form']);
  const iAdName = idx(['adname']);
  const iPlatform = idx(['platform']);
  const iCreated = idx(['createdtime', 'createdat', 'datecreated', 'date']);
  const iId = idx(['id', 'metaleadid']);
  const iProject = idx(['projectname', 'project']);
  const iNotes = idx(['notes', 'note']);

  const out: DeskImportPreviewRow[] = [];
  for (let r = 1; r < matrix.length; r++) {
    const cells = matrix[r] || [];
    const get = (i: number) => (i >= 0 ? String(cells[i] ?? '').trim() : '');
    const combinedName = [get(iFirst), get(iLast)].filter((s) => s && s !== '-').join(' ').trim();
    const healed = healIdentity(get(iName) || combinedName, get(iPhone), get(iEmail));
    const name = looksLikePersonName(healed.name)
      ? healed.name
      : looksLikePersonName(combinedName)
        ? combinedName
        : healed.name;
    const phone = digitsPhone(healed.phone);
    const email = healed.email;
    const campaign = get(iCampaign);
    const formName = get(iForm);
    const adName = get(iAdName);
    const campaignLabel =
      formName && formName !== '-' ? formName : campaign && campaign !== '-' ? campaign : '';
    const platform = get(iPlatform);
    const projectName = get(iProject) || guessProjectName(campaign, '');
    const createdAt = parsePrivyrDate(get(iCreated));
    const rawId = get(iId);
    const importRef =
      rawId && !/^ag:|^as:|^c:|^f:/i.test(rawId) ? rawId.slice(0, 120) : undefined;

    const formAnswers = collectFormAnswers(rawHeaders, cells);
    const extrasBlob = Object.entries(formAnswers)
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n');
    const shortLine = visitorMessageText(extrasBlob) || formatAnswerValue(campaignLabel);
    const notes = get(iNotes);
    const teamNote = notes && notes !== '-' ? notes.slice(0, 4000) : '';
    const message = shortLine.slice(0, 4000);

    const row: DeskImportPreviewRow = {
      line: r + 1,
      importKind: 'meta',
      name: name === '-' ? '' : name.slice(0, 120),
      phoneNumber: phone,
      ...(email && email.includes('@') ? { email: email.toLowerCase() } : {}),
      ...(message ? { message: message.slice(0, 4000) } : {}),
      ...(projectName ? { projectName } : {}),
      pageSource: (campaignLabel || adName || 'Meta sheet').slice(0, 120),
      crmSource: mapCrmSource(platform || campaign || 'meta'),
      stage: 'new_lead',
      temperature: 'cold',
      ...(importRef ? { importRef } : {}),
      ...(createdAt ? { createdAt } : {}),
      formAnswers,
      ...(teamNote ? { teamNote } : {}),
      status: 'ready',
    };

    if (!row.name && row.phoneNumber.length !== 10) {
      continue;
    }
    if (!row.name || row.phoneNumber.length !== 10) {
      row.status = 'bad';
      row.reason = !row.name ? 'Missing name' : 'Phone needs 10 digits';
    }
    out.push(row);
  }
  return out;
}

export function parseDeskCsvText(text: string): DeskImportPreviewRow[] {
  return mapDeskImportMatrix(parseCsv(text));
}

export function mapDeskImportMatrix(matrix: string[][]): DeskImportPreviewRow[] {
  const table = sliceFromHeaderRow(matrix);
  if (table.length < 2) return [];
  const headers = table[0].map(normHeader);
  const kind = detectDeskImportKind(headers);
  return kind === 'meta' ? mapMetaSheetRows(table) : mapPrivyrRows(table);
}

function sheetToMatrix(sheet: XLSX.WorkSheet | undefined): string[][] {
  if (!sheet) return [];
  const matrix = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    raw: false,
  }) as unknown[][];
  return matrix
    .map((row) => (Array.isArray(row) ? row.map((cell) => (cell == null ? '' : String(cell))) : []))
    .filter((row) => row.some((cell) => String(cell).trim() !== ''));
}

async function xlsxToMatrix(file: File): Promise<string[][]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', cellDates: true });
  const names = wb.SheetNames || [];
  const scored: { name: string; table: string[][]; rows: number; prefer: number }[] = [];
  for (const name of names) {
    const matrix = sheetToMatrix(wb.Sheets[name]);
    const table = sliceFromHeaderRow(matrix);
    if (table.length < 2 || !rowLooksLikeHeaders(table[0])) continue;
    scored.push({
      name,
      table,
      rows: table.length - 1,
      prefer: /realit/i.test(String(name || '')) ? 1 : 0,
    });
  }
  if (!scored.length) return sheetToMatrix(wb.Sheets[names[0]]);
  scored.sort((a, b) => b.prefer - a.prefer || b.rows - a.rows);
  return scored[0].table;
}

export async function fileToDeskImportRows(file: File): Promise<DeskImportPreviewRow[]> {
  const name = file.name.toLowerCase();
  let matrix: string[][] = [];
  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    matrix = await xlsxToMatrix(file);
  } else {
    const text = await file.text();
    matrix = parseCsv(text);
  }
  return mapDeskImportMatrix(matrix);
}
