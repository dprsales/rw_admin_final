/**
 * One list of what the person answered, the same on admin Leads and the CRM desk.
 * Question then answer, in the order they answered. Empty answers, ids, contact
 * details (shown in Contact) and the team's own sheet columns are left out.
 * Sheet / Excel notes are the team's: they live in Team Notes, not here.
 */

import {
  decodeSheetText,
  humanFormAnswerLabel,
  isHiddenFormKey,
  looksLikePrivyrLeadDump,
  prettyPlatformLabel,
  visitorMessageText,
} from './sheetLeadNote';

export type LeadAnswerSource = {
  source?: string;
  formTrack?: string;
  formAnswers?: Record<string, unknown>;
  message?: string;
  company?: string;
  visitorType?: string;
  challenge?: string;
  challengeNote?: string;
  goal?: string;
};

export type LeadAnswerRow = { key: string; question: string; answer: string };

/** Question wording from rw_main_frontend src/form/tracks.js (same as the team email). */
const SALE_FORM_QUESTIONS: Record<string, Record<string, string>> = {
  coaching: {
    role: 'Which of the below best describes your role?',
    experience: 'How long have you been in the real estate industry?',
    projectType: 'What type of projects do you sell most often?',
    challenges: 'What is the biggest challenge you are facing in your business?',
    goal: 'What would you like to achieve through sales coaching?',
    timeline: 'How soon do you wish to get started?',
    notes: 'Anything specific you would like us to discuss in your coaching session?',
  },
  consulting: {
    orgName: 'Name of your organisation',
    role: 'What best describes your role?',
    businessStage: 'Which stage is your business currently in?',
    servicesNeeded: 'Which consulting service are you looking for?',
    biggestChallenge: 'What is your biggest challenge right now?',
    challengeSeverity: 'How severely is this challenge affecting your business?',
    primaryGoal: 'What is your primary goal over the next 6 to 12 months?',
    hasSalesTeam: 'Do you currently have an in-house sales team?',
    triedSolutions: 'What have you already tried to overcome this challenge?',
    decisionMaker: 'Who will be the final decision-maker for this engagement?',
    reachOutReason: 'What made you reach out today?',
    investmentPlan: 'Are you planning to invest in solving this challenge?',
    successLooksLike: 'What would success look like after working with us?',
    notes: 'Anything specific our consultants should know before the meeting?',
  },
  realty: {
    orgName: 'Name of your organisation',
    projectName: 'Name of your project or venture',
    location: 'Where is your project located?',
    website: 'Website for your company or project',
    socialLinks: 'Social media profile links',
    unitsAvailable: 'Approximately how many units are available for sale?',
    objective: 'What is your primary objective for partnering with RW Realty?',
    projectStage: 'What is the current stage of your project?',
    enquirySource: 'Where do most of your enquiries currently come from?',
    finalizeTimeline: 'When are you planning to finalise your sales / marketing partner?',
    decisionMaker: 'Who will be the final decision-maker for this engagement?',
    reasonNow: 'Why are you looking for a sales and marketing partner now?',
    notes: 'Anything else you would like us to know about your project?',
  },
};

/** Guided finder wording from rw_main_frontend src/data/guidance.js. */
const FINDER_WHO: Record<string, string> = {
  developer: 'Developer / Builder',
  sales_leader: 'I lead a sales team',
  sales_pro: 'I sell homes',
  investor: 'I want to buy a home',
  unsure: 'Not sure',
};

const FINDER_CHALLENGE: Record<string, Record<string, string>> = {
  developer: {
    unsold_inventory: 'Homes are not selling',
    slow_sales: 'Sales are slow',
    team_performance: 'My sales team is not doing well',
    no_sales_setup: 'No sales team yet',
    positioning: "Buyers don't see why our project is special",
    all_of_above: 'All of these',
    other: 'Something else',
  },
  sales_leader: {
    team_performance: 'Team is not hitting numbers',
    low_closing: "People enquire, but they don't buy",
    process_crm: 'No clear sales process',
    positioning: 'Hard to explain the project / price',
    all_of_above: 'All of these',
    other: 'Something else',
  },
  sales_pro: {
    low_closing: "I don't close enough deals",
    luxury_skills: 'I want to sell bigger homes',
    career_growth: 'I want to grow in my job',
    other: 'Something else',
  },
};

const FINDER_GOAL: Record<string, string> = {
  train_team: 'Train my team',
  fix_process: 'Fix my sales pipeline',
  hand_over: 'Let RW sell for me',
};

/** Team-side columns from Privyr / Meta exports: about the ad or the team, not the person. */
const TEAM_SIDE_KEYS = new Set(
  [
    'assignedteammember',
    'followup',
    'groups',
    'tags',
    'lastactivity',
    'totalactivities',
    'firstresponsemins',
    'datecreated',
    'source',
    'dead',
    'owner',
    'clientreferenceid',
    'facebookpage',
    'facebookadset',
    'facebookad',
    'adname',
    'adsetname',
    'inboxurl',
    'leadstatus',
  ],
);

/** Where the lead came from: kept, but after the person's own answers. */
const ORIGIN_LABELS: Record<string, string> = {
  platform: 'Platform',
  campaignname: 'Ad campaign',
  facebookcampaign: 'Ad campaign',
  formname: 'Lead form',
  facebookform: 'Lead form',
};

const NOTE_KEYS = new Set(['notes', 'note', 'comments']);

const compact = (key: string) => String(key || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '');

function asText(raw: unknown): string {
  if (raw == null) return '';
  if (Array.isArray(raw)) return raw.map((v) => asText(v)).filter(Boolean).join(', ');
  if (typeof raw === 'boolean') return raw ? 'Yes' : 'No';
  if (typeof raw === 'object') return '';
  return decodeSheetText(raw).trim();
}

/**
 * Meta sends option codes like "builder_/_developer". Tidy only those; leave links,
 * emails, handles and anything the person typed with spaces exactly as given.
 */
function tidyCoded(value: string): string {
  if (!value || /\s/.test(value) || /[.@]|:\/\//.test(value)) return value;
  if (!value.includes('_')) return value;
  return value.replace(/_\/_/g, ' / ').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
}

/** A Meta / sheet column that is the question itself: show it as asked. */
function questionLabel(key: string): string {
  const k = String(key || '').trim().replace(/_+$/, '');
  const isQuestion = /\?$/.test(k) || /^(what|which|when|where|who|how|why|do|does|are|is|will|would|have|your)[_ ]/i.test(k);
  if (!isQuestion) return humanFormAnswerLabel(key);
  const text = k.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  const sentence = text.charAt(0).toUpperCase() + text.slice(1);
  return /\?$/.test(sentence) || !/^(what|which|when|where|who|how|why|do|does|are|is|will|would|have)\b/i.test(sentence)
    ? sentence
    : `${sentence}?`;
}

function isSaleForm(lead: LeadAnswerSource): boolean {
  const track = String(lead.formTrack || '');
  if (!SALE_FORM_QUESTIONS[track]) return false;
  if (lead.source === 'sale_form') return true;
  const keys = Object.keys(lead.formAnswers || {});
  return keys.some((key) => key !== 'notes' && SALE_FORM_QUESTIONS[track][key]);
}

function challengeLabel(value: string, who?: string): string {
  const lists = who && FINDER_CHALLENGE[who] ? [FINDER_CHALLENGE[who]] : [];
  lists.push(...Object.values(FINDER_CHALLENGE));
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => lists.map((list) => list[item]).find(Boolean) || tidyCoded(item))
    .join(', ');
}

/**
 * Real service choices the website can send as "Interested in". Some buttons send their
 * own place instead (the footer button sends "Footer", others "General enquiry",
 * "Template form"); that is where they clicked, not what they picked, so it is not shown.
 */
const REAL_INTERESTS: Record<string, string> = {
  'sales coaching': 'Sales Coaching',
  coaching: 'Sales Coaching',
  'sales consulting': 'Sales Consulting',
  consulting: 'Sales Consulting',
  'sales mandates': 'Sales Mandates',
  'rw realty mandate': 'Sales Mandates',
  'investment advisory': 'Investment Advisory',
  'brand consulting': 'Brand Consulting',
  'social media management': 'Social Media Management',
  'content library': 'Content Library',
  'joining team rw': 'Joining Team RW',
  'something else': 'Something else',
};

function realInterest(raw: string): string {
  return REAL_INTERESTS[String(raw || '').trim().toLowerCase()] || '';
}

/** "Interested in: X" / "Role: X" lines the website pop-up writes into the message. */
function popupLines(message?: string): { interest: string; role: string } {
  let interest = '';
  let role = '';
  for (const line of String(message || '').split('\n')) {
    const t = line.trim();
    if (!interest && /^Interested in:\s*/i.test(t)) interest = t.replace(/^Interested in:\s*/i, '');
    if (!role && /^Role:\s*/i.test(t)) role = t.replace(/^Role:\s*/i, '');
  }
  return { interest, role };
}

export function leadFormAnswers(lead: LeadAnswerSource): LeadAnswerRow[] {
  const rows: LeadAnswerRow[] = [];
  const origin: LeadAnswerRow[] = [];
  const seen = new Set<string>();
  const push = (target: LeadAnswerRow[], key: string, question: string, answer: string) => {
    const a = String(answer || '').trim();
    if (!a) return;
    const sig = `${question.toLowerCase()}|${a.toLowerCase()}`;
    if (seen.has(sig)) return;
    seen.add(sig);
    target.push({ key, question, answer: a });
  };

  const saleForm = isSaleForm(lead);
  const track = String(lead.formTrack || '');
  const answers = lead.formAnswers || {};

  // Website pop-up and guided finder.
  if (!saleForm) {
    const popup = popupLines(lead.message);
    if (lead.visitorType) {
      push(rows, 'visitorType', 'Who are you?', FINDER_WHO[lead.visitorType] || tidyCoded(lead.visitorType));
    }
    if (lead.challenge) {
      push(rows, 'challenge', 'What is the main challenge?', challengeLabel(lead.challenge, lead.visitorType));
    }
    if (lead.challengeNote) push(rows, 'challengeNote', 'In their words', lead.challengeNote);
    if (lead.goal) push(rows, 'goal', 'What do you want?', FINDER_GOAL[lead.goal] || tidyCoded(lead.goal));
    if (realInterest(popup.interest)) push(rows, 'interest', 'Interested in', realInterest(popup.interest));
    if (popup.role) push(rows, 'role', 'Role', popup.role);
  }

  for (const [key, raw] of Object.entries(answers)) {
    const c = compact(key);
    if (!c || isHiddenFormKey(key) || TEAM_SIDE_KEYS.has(c)) continue;
    const text = asText(raw);
    if (!text) continue;

    if (saleForm && SALE_FORM_QUESTIONS[track]?.[key]) {
      push(rows, key, SALE_FORM_QUESTIONS[track][key], text);
      continue;
    }
    if (ORIGIN_LABELS[c]) {
      push(origin, key, ORIGIN_LABELS[c], c === 'platform' ? prettyPlatformLabel(text) : tidyCoded(text));
      continue;
    }
    if (NOTE_KEYS.has(c)) {
      // Old imports kept the sheet's notes here; a pasted Privyr block is already split into answers.
      if (looksLikePrivyrLeadDump(text)) continue;
      push(rows, key, saleForm ? 'Anything else' : 'Sheet notes', text);
      continue;
    }
    push(rows, key, questionLabel(key), tidyCoded(text));
  }

  const hasOrg = rows.some((row) => row.key === 'orgName');
  if (lead.company && !hasOrg) push(rows, 'company', 'Company', lead.company);

  return [...rows, ...origin];
}

/** Prefix lines the website writes into the message for structured answers (shown above instead). */
const AUTO_LINE = /^(Interested in|Company|Role|Visitor|Challenge|In their words|Wants|Recommended):\s/i;

/**
 * Only what the person typed in a message box. The service form copy and the website
 * pop-up's answer lines are already in Form answers, so they are not repeated.
 * Meta sheet leads keep their short visitor note.
 */
export function leadVisitorMessage(lead: LeadAnswerSource): string {
  const text = String(lead.message || '').trim();
  if (!text) return '';
  if (isSaleForm(lead) && /^Track:/i.test(text)) return '';
  const note = visitorMessageText(text);
  if (note !== text) return note;
  return text
    .split('\n')
    .filter((line) => !AUTO_LINE.test(line.trim()))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
