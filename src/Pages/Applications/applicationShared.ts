export interface Application {
  _id: string;
  name: string;
  email: string;
  number: string;
  jobTitle: string;
  jobId?: string;
  referenceNo?: string;
  experience?: string;
  experienceLevel?: string;
  relevantExperience?: string;
  currentCtc?: string;
  expectedCtc?: string;
  currentLocation?: string;
  noticePeriod?: string;
  relocation?: string;
  workMode?: string;
  applicationSource?: string;
  referredBy?: string;
  applicationSourceOther?: string;
  privacyConsent?: string;
  ref1Name?: string;
  ref1Number?: string;
  ref1Relationship?: string;
  ref2Name?: string;
  ref2Number?: string;
  ref2Relationship?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  socialMediaSavvy?: string;
  aiTools?: string[];
  coverLetter: string;
  resumeFileName?: string;
  /** True when a resume is stored. It opens only through a signed link. */
  hasResume?: boolean;
  /** Hiring status from the Resume bank, null until the application is linked. */
  hiring?: { status: import('../../api/services').ResumeStatus; personId: string; notes: number } | null;
  /** Emails HR sent from admin. Only on the detail page. */
  emails?: { _id: string; to: string; subject: string; body: string; sentBy?: string; sentAt: string }[];
  /** Corrections HR made after the application came in. Only on the detail page. */
  editHistory?: { at: string; by: string; changes: Record<string, { from: unknown; to: unknown }> }[];
  createdAt: string;

  qImpact?: string;
  qDuties?: string;
  qMotivation?: string;
  qIntegrity?: string;
  qSetback?: string;
  qLoyalty?: string;
  qFlexibility?: string;
  qIndependence?: string;

  hexacoIntegrity?: string;
  hexacoLoyalty?: string;
  hexacoFlexibility?: string;
  hexacoMindset?: string;
  hexacoHonesty?: string;
  hexacoEmotionality?: string;
  hexacoExtraversion?: string;
  hexacoAgreeableness?: string;
  hexacoConscientiousness?: string;
  hexacoOpenness?: string;
  hexacoProblemSolving?: string;
  hexacoOverall?: string;
  hexacoAnswers?: string;
}

/** What HR may correct, with the names shown on screen. The API ignores anything else. */
export const EDIT_FIELD_LABELS = {
  jobTitle: 'Role applied for',
  name: 'Name',
  number: 'Phone',
  email: 'Email',
  currentLocation: 'Current location',
  linkedinUrl: 'LinkedIn',
  portfolioUrl: 'Portfolio',
  experience: 'Experience',
  experienceLevel: 'Experience level',
  relevantExperience: 'Sales or real estate experience',
  currentCtc: 'Current CTC',
  expectedCtc: 'Expected CTC',
  noticePeriod: 'Notice period',
  relocation: 'Open to relocate',
  workMode: 'Preferred work mode',
  applicationSource: 'Application source',
  applicationSourceOther: 'Source details',
  referredBy: 'Referred by',
  ref1Name: 'Reference 1 name',
  ref1Number: 'Reference 1 phone',
  ref1Relationship: 'Reference 1 relationship',
  ref2Name: 'Reference 2 name',
  ref2Number: 'Reference 2 phone',
  ref2Relationship: 'Reference 2 relationship',
} as const;
export type ApplicationEditField = keyof typeof EDIT_FIELD_LABELS;

/** Short-answer prompts, in the order the applicant saw them. */
export const CHARACTER_PROMPTS: { field: keyof Application; label: string }[] = [
  { field: 'qImpact', label: 'Biggest impact in the previous role' },
  { field: 'qDuties', label: 'Main duties and responsibilities' },
  { field: 'qMotivation', label: 'Why Team RW, and why this role now' },
  { field: 'qIntegrity', label: 'A time they chose not to bend the truth' },
  { field: 'qSetback', label: 'A target or deal they missed' },
  { field: 'qLoyalty', label: 'What keeps them long-term, and why moving on' },
  { field: 'qFlexibility', label: 'Adapting when plans changed' },
  {
    field: 'qIndependence',
    label: 'Supervisor needed, or independent player (Sales)',
  },
];

/**
 * Read-back for the three character traits that map to interview prompts.
 * Every band is affirming. Bands are 70+ / 45+ / below.
 */
const TRAIT_BANDS: { min: number; tag: string; text: string }[][] = [
  [
    { min: 70, tag: 'A firm line', text: 'Holds a clear line on honesty. Would flag an error against their own interest and will not cut corners to hit a number. This is the trust luxury clients pay for.' },
    { min: 45, tag: 'Principled and practical', text: 'Values doing the right thing and weighs it against real-world pressure. Chooses the honest path and can talk openly through the grey areas.' },
    { min: 0, tag: 'Results-driven', text: 'Pragmatic and outcome-focused. In a high-trust luxury environment, leaning a little more on transparency will pay back many times over.' },
  ],
  [
    { min: 70, tag: 'Sees it through', text: 'Commits and finishes what they start. Employers can count on them to stay the course when the work stops being exciting.' },
    { min: 45, tag: 'Committed, with eyes open', text: 'Gives real commitment while staying honest about their own growth, a healthy and grounded balance.' },
    { min: 0, tag: 'Opportunity-led', text: 'Goes where the opportunity is and keeps options open. Channelling that drive into a longer runway is where it compounds.' },
  ],
  [
    { min: 70, tag: 'Adapts fast', text: 'Stays calm when plans change and steps outside their lane without hesitation. That adaptability is gold on a fast-moving sales floor.' },
    { min: 45, tag: 'Steady and adaptable', text: 'Adapts well and still values some structure. Can flex when it matters without losing their footing.' },
    { min: 0, tag: 'Structured', text: 'Does their sharpest work with clear structure and rhythm. Building comfort with sudden change will widen the rooms they can win in.' },
  ],
];

export const TRAIT_KEYS: { label: string; field: keyof Application; bandIndex?: number }[] = [
  { label: 'Integrity', field: 'hexacoIntegrity', bandIndex: 0 },
  { label: 'Loyalty', field: 'hexacoLoyalty', bandIndex: 1 },
  { label: 'Flexibility', field: 'hexacoFlexibility', bandIndex: 2 },
  { label: 'Mindset', field: 'hexacoMindset' },
  { label: 'Honesty-Humility', field: 'hexacoHonesty' },
  { label: 'Emotionality', field: 'hexacoEmotionality' },
  { label: 'Extraversion', field: 'hexacoExtraversion' },
  { label: 'Agreeableness (versus Anger)', field: 'hexacoAgreeableness' },
  { label: 'Conscientiousness', field: 'hexacoConscientiousness' },
  { label: 'Openness to Experience', field: 'hexacoOpenness' },
  { label: 'Problem solving', field: 'hexacoProblemSolving' },
];

/** Stored scores arrive as strings like "83%". */
export const pctToNumber = (value?: string): number => {
  const parsed = parseInt(String(value ?? ''), 10);
  return Number.isNaN(parsed) ? 0 : parsed;
};

export const traitBand = (bandIndex: number | undefined, value?: string) => {
  if (bandIndex === undefined) return null;
  const pct = pctToNumber(value);
  const bands = TRAIT_BANDS[bandIndex];
  if (!bands) return null;
  return bands.find((band) => pct >= band.min) || bands[bands.length - 1];
};

/** Applied date with the time it came in, India time: "15 Dec 2026, 2:05 PM". */
export const formatApplicationDate = (value?: string) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  const day = date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
  const time = date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).toUpperCase();
  return `${day}, ${time}`;
};

export const applicationErrorMessage = (error: any): string =>
  error?.response?.data?.message ?? 'Something went wrong. Please try again.';

export const hasCharacterAnswers = (application: Application) =>
  CHARACTER_PROMPTS.some((prompt) => Boolean(String(application[prompt.field] || '').trim()));

export const hasHexacoScores = (application: Application) =>
  Boolean(application.hexacoOverall) ||
  TRAIT_KEYS.some((trait) => Boolean(String(application[trait.field] || '').trim()));
