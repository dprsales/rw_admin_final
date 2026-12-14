import React, { useEffect, useRef, useState } from 'react';
import DateField from '../../Components/Inputs/DateField';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from '@mui/material';
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../../Components/ConfirmDialog';
import { tokens } from '../../Theme/tokens';
import {
  acceptJoinDeclaration,
  acknowledgeJoinPolicy,
  deleteJoinDocument,
  fetchJoinDocumentBlob,
  getJoinDocuments,
  getJoinForm,
  getJoinPolicies,
  getJoinReadiness,
  markJoinStepComplete,
  requestJoinOtp,
  resolveInvitation,
  resumeJoinSession,
  saveJoinForm,
  skipJoinDocument,
  submitJoinPackage,
  uploadJoinDocument,
  verifyJoinOtp,
  type JoinDocumentItem,
  type JoinEducationRow,
  type JoinEmploymentRow,
  type JoinFormDraft,
  type JoinReferenceRow,
} from '../../api/services';

const JOIN_TOKEN_KEY = 'join_access_token';

/** Team RW join portal palette, mapped to the shared dark theme tokens. */
const JOIN = {
  primary: tokens.gold,
  primaryDark: tokens.goldHover,
  primarySoft: tokens.goldSoft,
  ink: tokens.text,
  muted: tokens.textMuted,
  border: tokens.border,
  bg: tokens.bg,
  card: tokens.panel,
  success: tokens.success,
  warn: tokens.warning,
};

const fieldSx = {
  '& .MuiOutlinedInput-root': {
    bgcolor: tokens.input,
    borderRadius: 1.5,
    minHeight: { xs: 48, md: 44 },
    transition: 'box-shadow 180ms ease, border-color 180ms ease',
    '& fieldset': { borderColor: JOIN.border },
    '&:hover fieldset': { borderColor: tokens.border },
    '&.Mui-focused': {
      boxShadow: `0 0 0 3px ${JOIN.primarySoft}`,
    },
    '&.Mui-focused fieldset': { borderColor: JOIN.primary, borderWidth: 1.5 },
  },
  '& .MuiInputBase-input': {
    py: { xs: 1.35, md: 1.15 },
  },
  '& .MuiFormHelperText-root': {
    mx: 0.5,
    mt: 0.75,
    mb: 0,
    lineHeight: 1.35,
  },
  '& .MuiInputLabel-root.Mui-focused': { color: JOIN.primary },
};

const fieldGridSpacing = { xs: 2.25, sm: 2 } as const;

const cardSx = {
  p: { xs: 2, sm: 2.5, md: 3 },
  borderRadius: { xs: 2, md: 2.5 },
  border: `1px solid ${JOIN.border}`,
  boxShadow: '0 10px 30px rgba(0, 0, 0, 0.4)',
  bgcolor: JOIN.card,
};

const STEPS = [
  'Start',
  'Personal',
  'Professional',
  'Education',
  'Work history',
  'References',
  'Bank',
  'Documents',
  'Policies',
  'NDNC',
  'Review',
] as const;

type JoinStepLabel = (typeof STEPS)[number];

/** Work history and professional references are for experienced joiners only. */
const FRESHER_HIDDEN_STEPS: JoinStepLabel[] = ['Work history', 'References'];

const NDNC_POLICY_ID = 'confidentiality_ndnc';
const NDNC_SIGNATURE_TYPE = 'ndnc_signature';

const STEP_HELP: Record<string, string> = {
  Start: 'Tell us if you are joining as a fresher or with prior work experience.',
  Personal: 'Your contact and family details for the joining record.',
  Professional: 'IDs and links used for onboarding checks.',
  Education: 'Add every relevant qualification, starting with the highest.',
  'Work history': 'List previous jobs from latest to oldest.',
  References: 'Optional. Add a manager or HR contact if you have one. You can skip this section.',
  Bank: 'Salary account details. Double-check IFSC and account number.',
  Documents: 'Upload clear PDF or image files. Preview before you finish.',
  Policies: 'Read each workplace policy in full, then accept it.',
  NDNC:
    'Read the NDNC and confidentiality rules, accept them, upload your signature, then confirm the joining declaration.',
  Review: 'Check that form, documents, and policies are complete, then submit your onboarding once.',
};

const stepsForCareer = (careerStage: '' | 'fresher' | 'experienced'): JoinStepLabel[] => {
  if (!careerStage) return ['Start'];
  if (careerStage === 'fresher') {
    return STEPS.filter((label) => !FRESHER_HIDDEN_STEPS.includes(label));
  }
  return [...STEPS];
};

const FORM_ISSUE_LABELS: Record<string, string> = {
  phone: 'Phone number',
  dateOfBirth: 'Date of birth',
  gender: 'Gender',
  fatherName: "Father's name",
  motherName: "Mother's name",
  maritalStatus: 'Marital status',
  spouseName: 'Spouse name',
  bloodGroup: 'Blood group',
  nationality: 'Nationality',
  currentCity: 'Current city',
  hometown: 'Hometown',
  languagesKnown: 'Languages known',
  currentAddress: 'Current address',
  permanentAddress: 'Permanent address',
  emergencyContactName: 'Emergency contact name',
  emergencyContactPhone: 'Emergency contact phone',
  emergencyContactRelation: 'Emergency relation',
  totalExperienceYears: 'Total experience',
  education: 'Education with year and marks',
  careerStage: 'Fresher or experienced',
  previousEmployment: 'Work history from latest to oldest',
  bankAccountHolderName: 'Bank account holder name',
  bankName: 'Bank name',
  bankAccountNumber: 'Bank account number',
  bankIfsc: 'IFSC',
  bankBranch: 'Bank branch',
};

const GENDER_OPTIONS = ['Male', 'Female', 'Non-binary', 'Prefer not to say', 'Other'];
const MARITAL_OPTIONS = ['Single', 'Married', 'Divorced', 'Widowed', 'Prefer not to say'];
const BLOOD_OPTIONS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'];
const NATIONALITY_OPTIONS = ['Indian', 'Other'];
const RELATION_OPTIONS = ['Spouse', 'Parent', 'Sibling', 'Friend', 'Relative', 'Colleague', 'Other'];
/** Workplace references only (manager, HR, lead, client). */
const REFERENCE_RELATION_OPTIONS = [
  'Reporting manager',
  'Former manager',
  'HR / People team',
  'Team lead / supervisor',
  'Client / business contact',
];
const QUALIFICATION_OPTIONS = [
  '10th',
  '12th',
  'Diploma',
  "Bachelor's",
  "Master's",
  'Doctorate',
  'Professional certification',
  'Other',
];
const emptyEducation = (): JoinEducationRow => ({
  qualification: '',
  institution: '',
  yearOfPassing: '',
  percentageOrCgpa: '',
  specialization: '',
});

const emptyEmployment = (): JoinEmploymentRow => ({
  companyName: '',
  designation: '',
  fromDate: '',
  toDate: '',
  lastCtc: '',
  reasonForLeaving: '',
  referenceName: '',
  referencePhone: '',
});

const emptyReference = (): JoinReferenceRow => ({
  name: '',
  relation: '',
  phone: '',
  email: '',
  organization: '',
  designation: '',
  address: '',
  yearsKnown: '',
});

const emptyForm = {
  phone: '',
  dateOfBirth: '',
  gender: '',
  alternatePhone: '',
  fatherName: '',
  motherName: '',
  maritalStatus: '',
  spouseName: '',
  bloodGroup: '',
  nationality: 'Indian',
  currentCity: '',
  hometown: '',
  languagesKnown: '',
  totalExperienceYears: '',
  passportNumber: '',
  drivingLicenseNumber: '',
  uanNumber: '',
  pfNumber: '',
  esiNumber: '',
  linkedInUrl: '',
  currentAddress: '',
  permanentAddress: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  emergencyContactRelation: '',
  education: [emptyEducation()],
  /** Local UI path. Maps to isFresher when saving. Empty until Start step is chosen. */
  careerStage: '' as '' | 'fresher' | 'experienced',
  isFresher: false,
  previousEmployment: [emptyEmployment()],
  references: [emptyReference()],
  bankAccountHolderName: '',
  bankName: '',
  bankAccountNumber: '',
  bankIfsc: '',
  bankBranch: '',
};

type JoinLocalDraft = {
  updatedAt: string;
  form: typeof emptyForm;
  activeStep: number;
  completedSteps: number[];
};

const joinLocalKey = (inviteToken: string) => `rw_join_local_draft_v2:${inviteToken}`;

const readJoinLocalDraft = (inviteToken: string): JoinLocalDraft | null => {
  if (!inviteToken || typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(joinLocalKey(inviteToken));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as JoinLocalDraft;
    if (!parsed?.form || !parsed?.updatedAt) return null;
    return {
      updatedAt: parsed.updatedAt,
      form: { ...emptyForm, ...parsed.form },
      activeStep: Number.isInteger(parsed.activeStep) ? parsed.activeStep : 0,
      completedSteps: Array.isArray(parsed.completedSteps)
        ? parsed.completedSteps.filter((step) => Number.isInteger(step))
        : [],
    };
  } catch {
    return null;
  }
};

const writeJoinLocalDraft = (inviteToken: string, draft: JoinLocalDraft) => {
  if (!inviteToken || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(joinLocalKey(inviteToken), JSON.stringify(draft));
  } catch {
    // Quota / private mode: ignore. Server draft still works on Save / Next.
  }
};

const clearJoinLocalDraft = (inviteToken: string) => {
  if (!inviteToken || typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(joinLocalKey(inviteToken));
  } catch {
    // ignore
  }
};

const mapServerDraftToForm = (draft: JoinFormDraft): typeof emptyForm => ({
  phone: draft.phone || '',
  dateOfBirth: draft.dateOfBirth || '',
  gender: draft.gender || '',
  alternatePhone: draft.alternatePhone || '',
  fatherName: draft.fatherName || '',
  motherName: draft.motherName || '',
  maritalStatus: draft.maritalStatus || '',
  spouseName: draft.spouseName || '',
  bloodGroup: draft.bloodGroup || '',
  nationality: draft.nationality || 'Indian',
  currentCity: draft.currentCity || '',
  hometown: draft.hometown || '',
  languagesKnown: draft.languagesKnown || '',
  totalExperienceYears: draft.totalExperienceYears || '',
  passportNumber: draft.passportNumber || '',
  drivingLicenseNumber: draft.drivingLicenseNumber || '',
  uanNumber: draft.uanNumber || '',
  pfNumber: draft.pfNumber || '',
  esiNumber: draft.esiNumber || '',
  linkedInUrl: draft.linkedInUrl || '',
  currentAddress: draft.currentAddress || '',
  permanentAddress: draft.permanentAddress || '',
  emergencyContactName: draft.emergencyContactName || '',
  emergencyContactPhone: draft.emergencyContactPhone || '',
  emergencyContactRelation: draft.emergencyContactRelation || '',
  education: draft.education?.length ? draft.education : [emptyEducation()],
  careerStage: '' as '' | 'fresher' | 'experienced',
  isFresher: Boolean(draft.isFresher),
  previousEmployment: draft.previousEmployment?.length
    ? draft.previousEmployment
    : [emptyEmployment()],
  references: draft.references?.length ? draft.references : [emptyReference()],
  bankAccountHolderName: draft.bankAccountHolderName || '',
  bankName: draft.bankName || '',
  bankAccountNumber: draft.bankAccountNumber || '',
  bankIfsc: draft.bankIfsc || '',
  bankBranch: draft.bankBranch || '',
});

const filled = (value?: string | boolean | null) => Boolean(String(value ?? '').trim());

const inferCareerStage = (
  draft: Pick<typeof emptyForm, 'isFresher' | 'totalExperienceYears' | 'previousEmployment' | 'careerStage'>,
): '' | 'fresher' | 'experienced' => {
  if (draft.careerStage === 'fresher' || draft.careerStage === 'experienced') return draft.careerStage;
  if (draft.isFresher) return 'fresher';
  const exp = Number(String(draft.totalExperienceYears || '').trim());
  if (Number.isFinite(exp) && exp > 0) return 'experienced';
  if (
    draft.previousEmployment.some(
      (row) =>
        filled(row.companyName) ||
        filled(row.designation) ||
        filled(row.fromDate) ||
        filled(row.toDate),
    )
  ) {
    return 'experienced';
  }
  return '';
};

const withCareerStage = (form: typeof emptyForm): typeof emptyForm => {
  const careerStage = inferCareerStage(form);
  return {
    ...form,
    careerStage,
    isFresher: careerStage === 'fresher',
  };
};

const formLooksFilled = (form: typeof emptyForm) => {
  const scalars = Object.entries(form).filter(
    ([key, value]) =>
      key !== 'education' &&
      key !== 'previousEmployment' &&
      key !== 'references' &&
      key !== 'isFresher' &&
      key !== 'careerStage' &&
      key !== 'nationality',
  );
  if (scalars.some(([, value]) => filled(String(value ?? '')))) return true;
  if (form.careerStage || form.isFresher) return true;
  if (form.education.some((row) => Object.values(row).some((value) => filled(value)))) return true;
  if (form.previousEmployment.some((row) => Object.values(row).some((value) => filled(value)))) {
    return true;
  }
  if (form.references.some((row) => Object.values(row).some((value) => filled(value)))) return true;
  return false;
};

/** Short labels for missing-field summaries (employee-facing). */
const FIELD_LABELS: Record<string, string> = {
  phone: 'mobile number',
  dateOfBirth: 'date of birth',
  gender: 'gender',
  fatherName: "father's name",
  motherName: "mother's name",
  maritalStatus: 'marital status',
  spouseName: "spouse's name",
  bloodGroup: 'blood group',
  nationality: 'nationality',
  currentCity: 'current city',
  hometown: 'hometown',
  languagesKnown: 'languages known',
  currentAddress: 'current address',
  permanentAddress: 'permanent address',
  emergencyContactName: 'emergency contact name',
  emergencyContactPhone: 'emergency contact phone',
  emergencyContactRelation: 'emergency contact relation',
  totalExperienceYears: 'total experience',
  education: 'education details',
  previousEmployment: 'work history',
  references: 'professional reference',
  bankAccountHolderName: 'account holder name',
  bankName: 'bank name',
  bankAccountNumber: 'account number',
  bankIfsc: 'IFSC code',
  bankBranch: 'bank branch',
  documents: 'required documents',
  policies: 'workplace policies',
  ndnc: 'NDNC acceptance',
  signature: 'NDNC signature',
  declaration: 'joining declaration',
};

/** One short line from missing keys. Never technical. */
const missingFieldsSummary = (errors: Record<string, string>): string => {
  const keys = Object.keys(errors);
  if (!keys.length) return '';

  // Section-level copy already written short
  if (keys.length === 1) {
    const only = keys[0];
    if (
      only === 'education' ||
      only === 'previousEmployment' ||
      only === 'references' ||
      only === 'documents' ||
      only === 'policies' ||
      only === 'ndnc' ||
      only === 'signature' ||
      only === 'declaration'
    ) {
      return errors[only];
    }
    const label = FIELD_LABELS[only] || 'this detail';
    return `Please add your ${label}.`;
  }

  if (keys.length === 2) {
    const a = FIELD_LABELS[keys[0]] || 'one field';
    const b = FIELD_LABELS[keys[1]] || 'another field';
    return `Please add your ${a} and ${b}.`;
  }

  return `Please complete ${keys.length} missing fields on this page.`;
};

/** Field-key map for inline errors (no long toast lists). */
const collectStepErrors = (
  stepIndex: number,
  form: typeof emptyForm,
): Record<string, string> => {
  const errors: Record<string, string> = {};
  const need = (key: string, ok: boolean, message = 'Please fill this in') => {
    if (!ok) errors[key] = message;
  };

  if (stepIndex === 0) {
    need(
      'careerStage',
      form.careerStage === 'fresher' || form.careerStage === 'experienced',
      'Choose fresher or experienced to continue.',
    );
  }
  if (stepIndex === 1) {
    need('phone', filled(form.phone));
    need('dateOfBirth', filled(form.dateOfBirth));
    need('gender', filled(form.gender));
    need('fatherName', filled(form.fatherName));
    need('motherName', filled(form.motherName));
    need('maritalStatus', filled(form.maritalStatus));
    if (form.maritalStatus === 'Married') need('spouseName', filled(form.spouseName));
    need('bloodGroup', filled(form.bloodGroup));
    need('nationality', filled(form.nationality));
    need('currentCity', filled(form.currentCity));
    need('hometown', filled(form.hometown));
    need('languagesKnown', filled(form.languagesKnown));
    need('currentAddress', filled(form.currentAddress));
    need('permanentAddress', filled(form.permanentAddress));
    need('emergencyContactName', filled(form.emergencyContactName));
    need('emergencyContactPhone', filled(form.emergencyContactPhone));
    need('emergencyContactRelation', filled(form.emergencyContactRelation));
  }
  if (stepIndex === 2 && form.careerStage !== 'fresher') {
    need('totalExperienceYears', filled(form.totalExperienceYears));
  }
  if (stepIndex === 3) {
    const eduOk = form.education.some(
      (row) =>
        filled(row.qualification) &&
        filled(row.institution) &&
        filled(row.yearOfPassing) &&
        filled(row.percentageOrCgpa),
    );
    need('education', eduOk, 'Add your education details to continue.');
  }
  if (stepIndex === 4 && form.careerStage !== 'fresher') {
    const jobOk = form.previousEmployment.some(
      (row) =>
        filled(row.companyName) &&
        filled(row.designation) &&
        filled(row.fromDate) &&
        filled(row.toDate),
    );
    need('previousEmployment', jobOk, 'Add at least one previous job to continue.');
  }
  // Step 5 (references) is optional on joining.
  if (stepIndex === 6) {
    need('bankAccountHolderName', filled(form.bankAccountHolderName));
    need('bankName', filled(form.bankName));
    need('bankAccountNumber', filled(form.bankAccountNumber));
    need('bankIfsc', filled(form.bankIfsc));
    need('bankBranch', filled(form.bankBranch));
  }
  return errors;
};

/** Never show API / validator garbage to employees. */
const looksTechnical = (text: string) =>
  /must be|should not|longer than|whitelist|forbidden|\.\d+\.|education\.|previousEmployment\.|references\.|status code|ECONN|Validation failed|class-validator/i.test(
    text,
  );

const errorMessage = (error: any): string => {
  const status = error?.response?.status;
  const message = error?.response?.data?.message;

  if (Array.isArray(message) || (typeof message === 'string' && looksTechnical(message))) {
    return 'Could not save. Please check this page and try again.';
  }

  if (typeof message === 'string') {
    const clean = message.trim();
    if (clean && clean.length <= 120 && !looksTechnical(clean)) return clean;
  }

  if (status === 401) return 'Your session expired. Open your invitation link again.';
  if (status === 403) return 'You cannot continue with this link.';
  if (status && status >= 500) return 'Something went wrong on our side. Please try again.';
  return 'Could not save. Please try again.';
};

const rowHasEducation = (row: (typeof emptyForm)['education'][number]) =>
  filled(row.qualification) ||
  filled(row.institution) ||
  filled(row.yearOfPassing) ||
  filled(row.percentageOrCgpa) ||
  filled(row.specialization);

const rowHasEmployment = (row: (typeof emptyForm)['previousEmployment'][number]) =>
  filled(row.companyName) ||
  filled(row.designation) ||
  filled(row.fromDate) ||
  filled(row.toDate);

const rowHasReference = (row: (typeof emptyForm)['references'][number]) =>
  filled(row.name) ||
  filled(row.relation) ||
  filled(row.phone) ||
  filled(row.email) ||
  filled(row.organization) ||
  filled(row.designation) ||
  filled(row.address) ||
  filled(row.yearsKnown);

/**
 * Step-aware draft payload:
 * - only current-step completeness is gated in the UI
 * - later list sections are omitted until that step (so step 1 never trips education errors)
 * - blank placeholder rows are dropped
 */
const buildJoinSavePayload = (
  form: typeof emptyForm,
  options?: { completedStep?: number; activeStep?: number },
) => {
  const step =
    typeof options?.activeStep === 'number'
      ? options.activeStep
      : typeof options?.completedStep === 'number'
        ? options.completedStep
        : 99;

  const payload: Record<string, unknown> = {
    phone: form.phone,
    dateOfBirth: form.dateOfBirth || undefined,
    gender: form.gender || undefined,
    alternatePhone: form.alternatePhone || undefined,
    fatherName: form.fatherName || undefined,
    motherName: form.motherName || undefined,
    maritalStatus: form.maritalStatus || undefined,
    spouseName: form.spouseName || undefined,
    bloodGroup: form.bloodGroup || undefined,
    nationality: form.nationality || undefined,
    currentCity: form.currentCity || undefined,
    hometown: form.hometown || undefined,
    languagesKnown: form.languagesKnown || undefined,
    totalExperienceYears: form.totalExperienceYears || undefined,
    passportNumber: form.passportNumber || undefined,
    drivingLicenseNumber: form.drivingLicenseNumber || undefined,
    uanNumber: form.uanNumber || undefined,
    pfNumber: form.pfNumber || undefined,
    esiNumber: form.esiNumber || undefined,
    linkedInUrl: form.linkedInUrl || undefined,
    currentAddress: form.currentAddress || undefined,
    permanentAddress: form.permanentAddress || undefined,
    emergencyContactName: form.emergencyContactName || undefined,
    emergencyContactPhone: form.emergencyContactPhone || undefined,
    emergencyContactRelation: form.emergencyContactRelation || undefined,
    isFresher: form.careerStage === 'fresher' || form.isFresher,
    bankAccountHolderName: form.bankAccountHolderName || undefined,
    bankName: form.bankName || undefined,
    bankAccountNumber: form.bankAccountNumber || undefined,
    bankIfsc: form.bankIfsc || undefined,
    bankBranch: form.bankBranch || undefined,
  };

  if (form.careerStage === 'fresher') {
    payload.totalExperienceYears = '0';
    payload.isFresher = true;
  }

  const education = form.education.filter(rowHasEducation);
  const previousEmployment =
    form.careerStage === 'fresher' || form.isFresher
      ? []
      : form.previousEmployment.filter(rowHasEmployment);
  const references =
    form.careerStage === 'fresher' || form.isFresher
      ? []
      : form.references.filter(rowHasReference);

  if (step >= 3 || education.length) payload.education = education;
  if (step >= 4 || form.careerStage === 'fresher' || form.isFresher || previousEmployment.length) {
    payload.previousEmployment = previousEmployment;
  }
  if (step >= 5 || form.careerStage === 'fresher' || references.length) {
    payload.references = references;
  }

  if (typeof options?.completedStep === 'number') {
    payload.completedStep = options.completedStep;
  }

  return payload;
};

const OptionSelect = ({
  label,
  value,
  options,
  onChange,
  required = false,
  error = false,
  helperText,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  required?: boolean;
  error?: boolean;
  helperText?: string;
}) => (
  <FormControl fullWidth size="medium" required={required} error={error} sx={fieldSx}>
    <InputLabel id={`${label}-label`}>{label}</InputLabel>
    <Select
      labelId={`${label}-label`}
      label={label}
      value={value || ''}
      onChange={(event) => onChange(String(event.target.value))}
      sx={{ minHeight: { xs: 48, md: 44 } }}
    >
      <MenuItem value="">
        <em>Select</em>
      </MenuItem>
      {options.map((option) => (
        <MenuItem key={option} value={option}>
          {option}
        </MenuItem>
      ))}
    </Select>
    {helperText ? (
      <Typography
        variant="caption"
        sx={{ mt: 0.75, mx: 0.5, color: error ? 'error.main' : 'text.secondary', lineHeight: 1.35 }}
      >
        {helperText}
      </Typography>
    ) : null}
  </FormControl>
);

const Field = ({ sx, ...props }: React.ComponentProps<typeof TextField>) => (
  <TextField
    size="medium"
    fullWidth
    sx={[fieldSx, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])] as any}
    {...props}
  />
);

const RepeatCard = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <Paper
    elevation={0}
    sx={{
      p: { xs: 1.75, sm: 2.25 },
      borderRadius: 2,
      border: `1px solid ${JOIN.border}`,
      bgcolor: tokens.panelAlt,
    }}
  >
    <Typography
      variant="subtitle2"
      sx={{ fontWeight: 700, color: JOIN.ink, mb: { xs: 1.5, sm: 1.75 }, letterSpacing: 0.2 }}
    >
      {title}
    </Typography>
    {children}
  </Paper>
);

const PrimaryButtonSx = {
  borderRadius: 1.5,
  textTransform: 'none' as const,
  fontWeight: 700,
  px: 2.5,
  py: { xs: 1.35, md: 1.1 },
  minHeight: { xs: 48, md: 44 },
  bgcolor: JOIN.primary,
  color: tokens.black,
  boxShadow: 'none',
  transition: 'background-color 180ms ease, box-shadow 180ms ease',
  '&:hover': { bgcolor: JOIN.primaryDark, boxShadow: '0 6px 16px rgba(0, 0, 0, 0.4)' },
};

const OutlineButtonSx = {
  borderRadius: 1.5,
  textTransform: 'none' as const,
  fontWeight: 600,
  px: 2.25,
  py: { xs: 1.25, md: 1.05 },
  minHeight: { xs: 48, md: 44 },
  borderColor: JOIN.border,
  color: JOIN.ink,
  '&:hover': { borderColor: JOIN.primary, bgcolor: JOIN.primarySoft },
};

const isImageMime = (mime: string) => mime.startsWith('image/');
const isPdfMime = (mime: string) => mime === 'application/pdf' || mime.includes('pdf');

const DocumentPreviewCard = ({
  doc,
  accessToken,
  busy,
  deleting,
  skipping,
  onUpload,
  onDelete,
  onSkip,
}: {
  doc: JoinDocumentItem;
  accessToken: string;
  busy: boolean;
  deleting: boolean;
  skipping?: boolean;
  onUpload: (file: File) => void;
  onDelete: () => void;
  onSkip?: (reason: string) => void;
}) => {
  const inputId = `join-doc-${doc.documentType}`;
  const hasFile = (doc.sizeBytes || 0) > 0 && Boolean(doc.mimeType);
  const needsReupload = doc.status === 'Re-upload Required';
  const isSkipped = doc.status === 'Skipped';
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewMime, setPreviewMime] = useState(doc.mimeType || '');
  const [previewError, setPreviewError] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [skipOpen, setSkipOpen] = useState(false);
  const [skipReason, setSkipReason] = useState('');
  const [skipError, setSkipError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let objectUrl = '';

    if (!hasFile || !accessToken) {
      setPreviewUrl('');
      setPreviewMime('');
      setPreviewError('');
      return undefined;
    }

    setPreviewLoading(true);
    setPreviewError('');
    fetchJoinDocumentBlob(accessToken, doc.documentType)
      .then(({ blob, mimeType }) => {
        const url = URL.createObjectURL(blob);
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setPreviewUrl(url);
        setPreviewMime(mimeType || doc.mimeType || blob.type || '');
      })
      .catch(() => {
        if (cancelled) return;
        setPreviewError('Preview unavailable. Try upload again.');
        setPreviewUrl('');
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [accessToken, doc.documentType, doc.version, doc.status, doc.mimeType, hasFile]);

  const locked = doc.status === 'Locked' || doc.status === 'Approved';
  const isOptional = !doc.required;
  const canSkip = Boolean(doc.allowSkip && doc.required && onSkip && !locked && !isSkipped);
  const statusLabel = needsReupload
    ? 'Re-upload Required'
    : isSkipped
      ? 'Skipped'
      : hasFile
        ? doc.status
        : isOptional
          ? 'Optional'
          : doc.allowSkip
            ? 'Required or skip'
            : 'Required';
  const chipColor =
    doc.status === 'Approved' || doc.status === 'Locked'
      ? 'success'
      : isSkipped
        ? 'default'
        : needsReupload
          ? 'warning'
          : hasFile
            ? 'info'
            : isOptional
              ? 'default'
              : 'warning';

  return (
    <Paper
      elevation={0}
      sx={{
        p: 2.25,
        borderRadius: 2,
        border: `1px solid ${needsReupload ? tokens.warning : JOIN.border}`,
        bgcolor: needsReupload ? tokens.warningSoft : JOIN.card,
        transition: 'border-color 180ms ease, box-shadow 180ms ease',
        '&:hover': {
          boxShadow: '0 8px 20px rgba(0, 0, 0, 0.4)',
        },
      }}
    >
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'stretch' }}>
        <Box
          sx={{
            width: { xs: '100%', sm: 132 },
            minHeight: 104,
            borderRadius: 1.5,
            border: '1px dashed',
            borderColor: needsReupload ? tokens.warning : hasFile ? tokens.success : tokens.border,
            bgcolor: needsReupload
              ? tokens.warningSoft
              : hasFile
                ? tokens.successSoft
                : tokens.input,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            flexShrink: 0,
          }}
          aria-busy={previewLoading}
        >
          {!hasFile && (
            <Stack alignItems="center" spacing={0.5} px={1} textAlign="center">
              <UploadFileOutlinedIcon color="disabled" aria-hidden="true" />
              <Typography variant="caption" color="text.secondary">
                No file yet
              </Typography>
            </Stack>
          )}
          {hasFile && previewLoading && <CircularProgress size={22} />}
          {hasFile && !previewLoading && previewError && (
            <Typography variant="caption" color="error" px={1} textAlign="center">
              {previewError}
            </Typography>
          )}
          {hasFile && !previewLoading && previewUrl && isImageMime(previewMime) && (
            <Box
              component="img"
              src={previewUrl}
              alt={`${doc.label} preview`}
              sx={{ width: '100%', height: 104, objectFit: 'cover', display: 'block' }}
            />
          )}
          {hasFile && !previewLoading && previewUrl && isPdfMime(previewMime) && (
            <Stack alignItems="center" spacing={0.5}>
              <PictureAsPdfOutlinedIcon color="error" aria-hidden="true" />
              <Typography variant="caption" color="text.secondary">
                PDF ready
              </Typography>
            </Stack>
          )}
          {hasFile &&
            !previewLoading &&
            previewUrl &&
            !isImageMime(previewMime) &&
            !isPdfMime(previewMime) && (
              <Stack alignItems="center" spacing={0.5}>
                <ImageOutlinedIcon color="action" aria-hidden="true" />
                <Typography variant="caption" color="text.secondary">
                  File ready
                </Typography>
              </Stack>
            )}
        </Box>

        <Stack spacing={1.25} flex={1} justifyContent="space-between">
          <Box>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography fontWeight={700}>{doc.label}</Typography>
              <Chip size="small" color={chipColor} label={statusLabel} role="status" />
            </Stack>
            <Typography variant="body2" color="text.secondary" mt={0.5}>
              {isSkipped
                ? `Skipped${doc.skipReason ? `: ${doc.skipReason}` : ''}`
                : hasFile
                  ? `${doc.originalFileName || 'Uploaded file'}${doc.version ? ` · v${doc.version}` : ''}`
                  : needsReupload
                    ? 'Previous file removed. Upload a new file.'
                    : isOptional
                      ? 'Optional. PDF, JPG, or PNG up to 5 MB'
                      : 'PDF, JPG, or PNG up to 5 MB'}
            </Typography>
            {needsReupload && doc.rejectionReason && (
              <Alert severity="warning" sx={{ mt: 1 }} role="alert">
                Re-upload needed: {doc.rejectionReason}
              </Alert>
            )}
            {skipOpen && (
              <Stack spacing={1} mt={1.25}>
                <Field
                  label="Why are you skipping this?"
                  value={skipReason}
                  onChange={(e) => {
                    setSkipReason(e.target.value);
                    if (skipError) setSkipError('');
                  }}
                  multiline
                  minRows={2}
                  required
                  error={Boolean(skipError)}
                  helperText={
                    skipError || `Tell HR why you cannot upload ${doc.label.toLowerCase()} right now.`
                  }
                />
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Button
                    variant="contained"
                    disabled={skipping || busy || deleting}
                    sx={PrimaryButtonSx}
                    onClick={() => {
                      const reason = skipReason.trim();
                      if (reason.length < 5) {
                        setSkipError('Please write a short reason (at least a few words).');
                        return;
                      }
                      onSkip?.(reason);
                    }}
                  >
                    {skipping ? 'Saving…' : 'Confirm skip'}
                  </Button>
                  <Button
                    variant="outlined"
                    disabled={skipping}
                    sx={OutlineButtonSx}
                    onClick={() => {
                      setSkipOpen(false);
                      setSkipReason('');
                      setSkipError('');
                    }}
                  >
                    Cancel
                  </Button>
                </Stack>
              </Stack>
            )}
          </Box>

          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {hasFile && previewUrl && (
              <Button
                variant="outlined"
                sx={OutlineButtonSx}
                onClick={() => setDialogOpen(true)}
                disabled={previewLoading}
              >
                Preview
              </Button>
            )}
            <Button
              variant="contained"
              component="label"
              disabled={busy || deleting || locked || skipping}
              sx={{
                ...PrimaryButtonSx,
                ...(needsReupload
                  ? { bgcolor: JOIN.warn, color: tokens.black, '&:hover': { bgcolor: tokens.goldHover } }
                  : {}),
              }}
            >
              {busy
                ? 'Uploading…'
                : needsReupload
                  ? 'Re-upload'
                  : hasFile
                    ? 'Replace'
                    : isSkipped
                      ? 'Upload instead'
                      : 'Upload'}
              <input
                id={inputId}
                hidden
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (!file) return;
                  if (hasFile) {
                    setPendingFile(file);
                    return;
                  }
                  onUpload(file);
                }}
              />
            </Button>
            {canSkip && !hasFile && !skipOpen && (
              <Button
                variant="outlined"
                disabled={busy || deleting || skipping}
                sx={OutlineButtonSx}
                onClick={() => setSkipOpen(true)}
              >
                Skip
              </Button>
            )}
            {hasFile && !locked && (
              <Button
                variant="outlined"
                color="warning"
                disabled={busy || deleting || skipping}
                sx={OutlineButtonSx}
                onClick={() => setDeleteConfirmOpen(true)}
              >
                {deleting ? 'Deleting…' : 'Delete'}
              </Button>
            )}
          </Stack>
        </Stack>
      </Stack>

      <ConfirmDialog
        open={Boolean(pendingFile)}
        title="Replace this file?"
        confirmLabel="Replace file"
        tone="danger"
        confirmDisabled={!pendingFile || busy || deleting}
        onConfirm={() => {
          if (!pendingFile) return;
          const file = pendingFile;
          setPendingFile(null);
          onUpload(file);
        }}
        onClose={() => setPendingFile(null)}
      >
        <Typography variant="body2" color="text.secondary">
          The current file will be removed from storage and replaced with{' '}
          {pendingFile?.name || 'the new file'}.
        </Typography>
      </ConfirmDialog>

      <ConfirmDialog
        open={deleteConfirmOpen}
        title="Delete this file?"
        description={`${doc.label} will be removed from the joining form and deleted from storage. This cannot be undone.`}
        confirmLabel="Delete file"
        tone="danger"
        loading={deleting}
        onConfirm={() => {
          setDeleteConfirmOpen(false);
          onDelete();
        }}
        onClose={() => setDeleteConfirmOpen(false)}
      />

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>{doc.label}</DialogTitle>
        <DialogContent dividers>
          {previewUrl && isImageMime(previewMime) && (
            <Box
              component="img"
              src={previewUrl}
              alt={`${doc.label} full preview`}
              sx={{ maxWidth: '100%', maxHeight: '70vh', display: 'block', mx: 'auto' }}
            />
          )}
          {previewUrl && isPdfMime(previewMime) && (
            <Box
              component="iframe"
              title={`${doc.label} PDF preview`}
              src={previewUrl}
              sx={{ width: '100%', height: '70vh', border: 0 }}
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
};

const Join: React.FC = () => {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [code, setCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [accessToken, setAccessToken] = useState(() => sessionStorage.getItem(JOIN_TOKEN_KEY) || '');
  const [form, setForm] = useState(emptyForm);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [startFreshOpen, setStartFreshOpen] = useState(false);
  const [localSavedAt, setLocalSavedAt] = useState<string | null>(null);
  const skipServerHydrate = useRef(false);
  const [advancing, setAdvancing] = useState(false);
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();

  useEffect(() => {
    setStepErrors({});
  }, [activeStep]);

  const clearStepError = (key: string) => {
    setStepErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const fieldError = (key: string) => Boolean(stepErrors[key]);
  const fieldHelper = (key: string, fallback?: string) => stepErrors[key] || fallback;

  const StepIssuesAlert = () =>
    Object.keys(stepErrors).length ? (
      <Alert
        id="join-step-issues"
        severity="warning"
        variant="outlined"
        sx={{
          borderRadius: 2,
          borderColor: tokens.warning,
          bgcolor: tokens.warningSoft,
          color: JOIN.ink,
          '& .MuiAlert-icon': { color: tokens.warning },
        }}
      >
        {missingFieldsSummary(stepErrors)}
      </Alert>
    ) : null;

  const { data, isPending, isError } = useQuery({
    queryKey: ['join', token],
    queryFn: () => resolveInvitation(token),
    enabled: Boolean(token),
    retry: false,
  });

  const refused = !token || isError || (!isPending && !data?.valid);
  const verified = Boolean(data?.emailVerified);

  useEffect(() => {
    if (!token || !verified || accessToken) return;
    let cancelled = false;
    resumeJoinSession(token)
      .then((session) => {
        if (cancelled) return;
        sessionStorage.setItem(JOIN_TOKEN_KEY, session.accessToken);
        setAccessToken(session.accessToken);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [token, verified, accessToken]);

  const formQuery = useQuery({
    queryKey: ['join-form', accessToken],
    queryFn: () => getJoinForm(accessToken),
    enabled: Boolean(accessToken),
    retry: false,
  });

  const documentsQuery = useQuery({
    queryKey: ['join-documents', accessToken],
    queryFn: () => getJoinDocuments(accessToken),
    enabled: Boolean(accessToken),
    retry: false,
  });

  const policiesQuery = useQuery({
    queryKey: ['join-policies', accessToken],
    queryFn: () => getJoinPolicies(accessToken),
    enabled: Boolean(accessToken),
    retry: false,
  });

  const readinessQuery = useQuery({
    queryKey: ['join-readiness', accessToken],
    queryFn: () => getJoinReadiness(accessToken),
    enabled: Boolean(accessToken),
    retry: false,
  });

  const [uploadingType, setUploadingType] = useState('');
  const [deletingType, setDeletingType] = useState('');
  const [skippingType, setSkippingType] = useState('');
  const [ackingPolicyId, setAckingPolicyId] = useState('');
  const [declarationChecked, setDeclarationChecked] = useState(false);

  // One-time hydrate: prefer this-device draft when it is newer than the server draft.
  useEffect(() => {
    const draft = formQuery.data as JoinFormDraft | undefined;
    if (!draft || !accessToken || hydrated) return;
    if (skipServerHydrate.current) {
      skipServerHydrate.current = false;
      setHydrated(true);
      return;
    }

    const serverForm = mapServerDraftToForm(draft);
    const serverSteps = Array.from(
      new Set((draft.joinCompletedSteps || []).filter((step) => Number.isInteger(step))),
    ).sort((a, b) => a - b);
    const serverAt = Date.parse(String(draft.formDraftSavedAt || draft.personalSectionSavedAt || '')) || 0;
    const local = readJoinLocalDraft(token);
    const localAt = local ? Date.parse(local.updatedAt) || 0 : 0;
    const useLocal =
      Boolean(local) &&
      formLooksFilled(local!.form) &&
      (localAt >= serverAt || !formLooksFilled(serverForm));

    if (useLocal && local) {
      const localForm = withCareerStage(local.form);
      setForm(localForm);
      setActiveStep(Math.min(Math.max(0, local.activeStep), STEPS.length - 1));
      setCompletedSteps(
        local.completedSteps.length
          ? Array.from(new Set(local.completedSteps)).sort((a, b) => a - b)
          : serverSteps,
      );
      setLocalSavedAt(local.updatedAt);
      setStatusMessage('Restored your progress on this device.');
    } else {
      const nextForm = withCareerStage(serverForm);
      setForm(nextForm);
      setCompletedSteps(serverSteps);
      const visible = stepsForCareer(nextForm.careerStage);
      const nextOpen = visible.find((label) => !serverSteps.includes(STEPS.indexOf(label)));
      setActiveStep(nextOpen ? STEPS.indexOf(nextOpen) : 0);
      setLocalSavedAt(null);
    }

    setSavedAt(draft.formDraftSavedAt || draft.personalSectionSavedAt);
    setHydrated(true);
  }, [formQuery.data, accessToken, hydrated, token]);

  // Keep typing safe across refresh / brief offline. Does not replace Save draft to the server.
  useEffect(() => {
    if (!hydrated || !token || !accessToken) return;
    const timer = window.setTimeout(() => {
      const updatedAt = new Date().toISOString();
      writeJoinLocalDraft(token, {
        updatedAt,
        form,
        activeStep,
        completedSteps,
      });
      setLocalSavedAt(updatedAt);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [form, activeStep, completedSteps, hydrated, token, accessToken]);

  // If career path changes, never leave the user on a hidden step.
  useEffect(() => {
    if (!hydrated) return;
    if (!form.careerStage && activeStep !== 0) {
      setActiveStep(0);
      return;
    }
    const label = STEPS[activeStep];
    if (form.careerStage === 'fresher' && FRESHER_HIDDEN_STEPS.includes(label)) {
      setActiveStep(STEPS.indexOf('Education'));
    }
  }, [form.careerStage, activeStep, hydrated]);

  const sendOtp = useMutation({
    mutationFn: () => requestJoinOtp(token),
    onSuccess: (response) => {
      setOtpSent(true);
      setStatusMessage(response.message);
      toast.success(response.message);
    },
    onError: (error: any) => toast.error(errorMessage(error)),
  });

  const verifyOtp = useMutation({
    mutationFn: () => verifyJoinOtp(token, code.trim()),
    onSuccess: async (session) => {
      sessionStorage.setItem(JOIN_TOKEN_KEY, session.accessToken);
      setAccessToken(session.accessToken);
      setStatusMessage('Email verified. Complete each section below.');
      toast.success('Email verified');
      await queryClient.invalidateQueries({ queryKey: ['join', token] });
    },
    onError: (error: any) => toast.error(errorMessage(error)),
  });

  const applyProgressDraft = (draft: JoinFormDraft) => {
    setSavedAt(draft.formDraftSavedAt || draft.personalSectionSavedAt);
    const savedSteps = Array.from(
      new Set((draft.joinCompletedSteps || []).filter((step) => Number.isInteger(step))),
    ).sort((a, b) => a - b);
    setCompletedSteps(savedSteps);
    queryClient.setQueryData(['join-form', accessToken], draft);
    queryClient.invalidateQueries({ queryKey: ['join-readiness', accessToken] });
    if (token) {
      const updatedAt = new Date().toISOString();
      writeJoinLocalDraft(token, {
        updatedAt,
        form,
        activeStep,
        completedSteps: savedSteps,
      });
      setLocalSavedAt(updatedAt);
    }
  };

  const confirmStartFresh = () => {
    clearJoinLocalDraft(token);
    skipServerHydrate.current = true;
    setForm({ ...emptyForm });
    setActiveStep(0);
    setCompletedSteps([]);
    setStepErrors({});
    setLocalSavedAt(null);
    setStatusMessage('Form cleared on this device. Start again when you are ready.');
    setStartFreshOpen(false);
    toast.success('Form cleared on this device');
  };

  const saveForm = useMutation({
    mutationFn: (completedStep?: number) =>
      saveJoinForm(
        accessToken,
        buildJoinSavePayload(form, {
          completedStep,
          activeStep: typeof completedStep === 'number' ? completedStep : activeStep,
        }) as Parameters<typeof saveJoinForm>[1],
      ),
    onSuccess: (draft, completedStep) => {
      applyProgressDraft(draft);
      setStatusMessage(
        typeof completedStep === 'number'
          ? `${STEPS[completedStep]} saved. Continue when you are ready.`
          : 'Details saved. You can return later with the same invitation link.',
      );
      toast.success(typeof completedStep === 'number' ? 'Section saved' : 'Details saved');
    },
    onError: (error: any) => toast.error(errorMessage(error)),
  });

  const uploadDocument = useMutation({
    mutationFn: ({ documentType, file }: { documentType: string; file: File }) =>
      uploadJoinDocument(accessToken, documentType, file),
    onSuccess: (checklist) => {
      setUploadingType('');
      const message = `Documents updated: ${checklist.uploadedCount} of ${checklist.requiredCount} required files uploaded.`;
      setStatusMessage(message);
      toast.success(message);
      queryClient.setQueryData(['join-documents', accessToken], checklist);
      queryClient.invalidateQueries({ queryKey: ['join-readiness', accessToken] });
    },
    onError: (error: any) => {
      setUploadingType('');
      toast.error(errorMessage(error));
    },
  });

  const deleteDocument = useMutation({
    mutationFn: (documentType: string) => deleteJoinDocument(accessToken, documentType),
    onSuccess: (checklist) => {
      setDeletingType('');
      const message = `Documents updated: ${checklist.uploadedCount} of ${checklist.requiredCount} required files uploaded.`;
      setStatusMessage(message);
      toast.success(message);
      queryClient.setQueryData(['join-documents', accessToken], checklist);
      queryClient.invalidateQueries({ queryKey: ['join-readiness', accessToken] });
    },
    onError: (error: any) => {
      setDeletingType('');
      toast.error(errorMessage(error));
    },
  });

  const skipDocument = useMutation({
    mutationFn: ({ documentType, reason }: { documentType: string; reason: string }) =>
      skipJoinDocument(accessToken, documentType, reason),
    onSuccess: (checklist) => {
      setSkippingType('');
      const message = `Documents updated: ${checklist.uploadedCount} of ${checklist.requiredCount} required files ready.`;
      setStatusMessage(message);
      toast.success('Skip saved with your reason');
      queryClient.setQueryData(['join-documents', accessToken], checklist);
      queryClient.invalidateQueries({ queryKey: ['join-readiness', accessToken] });
    },
    onError: (error: any) => {
      setSkippingType('');
      toast.error(errorMessage(error));
    },
  });

  const acknowledgePolicy = useMutation({
    mutationFn: (policyId: string) => acknowledgeJoinPolicy(accessToken, policyId),
    onSuccess: (state) => {
      setAckingPolicyId('');
      const message = `Policies accepted: ${state.acknowledgedCount} of ${state.requiredCount}.`;
      setStatusMessage(message);
      toast.success(message);
      queryClient.setQueryData(['join-policies', accessToken], state);
      queryClient.invalidateQueries({ queryKey: ['join-readiness', accessToken] });
    },
    onError: (error: any) => {
      setAckingPolicyId('');
      toast.error(errorMessage(error));
    },
  });

  const acceptDeclaration = useMutation({
    mutationFn: () => acceptJoinDeclaration(accessToken),
    onSuccess: (state) => {
      setDeclarationChecked(true);
      setStatusMessage('Joining declaration accepted. Open Review to submit your onboarding.');
      toast.success('Joining declaration accepted');
      queryClient.setQueryData(['join-policies', accessToken], state);
      queryClient.invalidateQueries({ queryKey: ['join-readiness', accessToken] });
    },
    onError: (error: any) => toast.error(errorMessage(error)),
  });

  const submitPackage = useMutation({
    mutationFn: () => submitJoinPackage(accessToken),
    onSuccess: (state) => {
      const message = state.alreadySubmitted
        ? 'Your onboarding is submitted. HR will review it next.'
        : 'Onboarding submitted.';
      setStatusMessage(message);
      toast.success(message);
      queryClient.setQueryData(['join-readiness', accessToken], state);
    },
    onError: (error: any) => toast.error(errorMessage(error)),
  });

  useEffect(() => {
    if (policiesQuery.data?.declaration.accepted) {
      setDeclarationChecked(true);
    }
  }, [policiesQuery.data?.declaration.accepted]);

  const setField = (key: keyof typeof emptyForm, value: string | boolean) => {
    clearStepError(String(key));
    setForm((current) => ({ ...current, [key]: value }));
  };

  const updateEducation = (index: number, key: keyof JoinEducationRow, value: string) => {
    clearStepError('education');
    setForm((current) => ({
      ...current,
      education: current.education.map((row, i) => (i === index ? { ...row, [key]: value } : row)),
    }));
  };

  const updateEmployment = (index: number, key: keyof JoinEmploymentRow, value: string) => {
    clearStepError('previousEmployment');
    setForm((current) => ({
      ...current,
      previousEmployment: current.previousEmployment.map((row, i) =>
        i === index ? { ...row, [key]: value } : row,
      ),
    }));
  };

  const updateReference = (index: number, key: keyof JoinReferenceRow, value: string) => {
    clearStepError('references');
    setForm((current) => ({
      ...current,
      references: current.references.map((row, i) => (i === index ? { ...row, [key]: value } : row)),
    }));
  };

  const actionError =
    sendOtp.error ||
    verifyOtp.error ||
    saveForm.error ||
    formQuery.error ||
    documentsQuery.error ||
    uploadDocument.error ||
    deleteDocument.error ||
    policiesQuery.error ||
    acknowledgePolicy.error ||
    acceptDeclaration.error ||
    readinessQuery.error ||
    submitPackage.error;
  const showForm = Boolean(accessToken) && verified;
  const visibleSteps = stepsForCareer(form.careerStage);
  const documentsStepIndex = STEPS.indexOf('Documents');
  const policiesStepIndex = STEPS.indexOf('Policies');
  const ndncStepIndex = STEPS.indexOf('NDNC');
  const reviewStepIndex = STEPS.indexOf('Review');
  const bankStepIndex = STEPS.indexOf('Bank');
  const isDocumentsStep = activeStep === documentsStepIndex;
  const isPoliciesStep = activeStep === policiesStepIndex;
  const isNdncStep = activeStep === ndncStepIndex;
  const isReviewStep = activeStep === reviewStepIndex;
  const hideDraftSave = isDocumentsStep || isPoliciesStep || isNdncStep || isReviewStep;

  const setCareerStage = (stage: 'fresher' | 'experienced') => {
    clearStepError('careerStage');
    setForm((current) => {
      if (stage === 'fresher') {
        return {
          ...current,
          careerStage: 'fresher',
          isFresher: true,
          totalExperienceYears: '0',
          previousEmployment: [emptyEmployment()],
          references: [emptyReference()],
          uanNumber: '',
          pfNumber: '',
          esiNumber: '',
        };
      }
      return {
        ...current,
        careerStage: 'experienced',
        isFresher: false,
        totalExperienceYears:
          current.totalExperienceYears === '0' ? '' : current.totalExperienceYears,
      };
    });
  };

  const goToAdjacentVisibleStep = (direction: -1 | 1) => {
    const currentLabel = STEPS[activeStep];
    const visibleIndex = visibleSteps.indexOf(currentLabel);
    const fallbackIndex = direction > 0 ? 0 : visibleSteps.length - 1;
    const nextLabel =
      visibleSteps[
        visibleIndex >= 0 ? visibleIndex + direction : fallbackIndex
      ];
    if (!nextLabel) return;
    setActiveStep(STEPS.indexOf(nextLabel));
  };

  const renderStep = () => {
    if (activeStep === 0) {
      return (
        <Stack spacing={{ xs: 2, sm: 2.25 }}>
          <StepIssuesAlert />
          {stepErrors.careerStage ? (
            <Alert severity="warning" variant="outlined" sx={{ borderRadius: 2 }}>
              {stepErrors.careerStage}
            </Alert>
          ) : null}
          <Typography variant="body2" color="text.secondary">
            Choose one. This hides work history and employer references for freshers.
          </Typography>
          <Grid container spacing={fieldGridSpacing}>
            {(
              [
                {
                  id: 'fresher' as const,
                  title: 'Fresher',
                  body: 'No previous full-time job. We will skip work history and employer references.',
                },
                {
                  id: 'experienced' as const,
                  title: 'Experienced',
                  body: 'You have worked before. We will ask for jobs and optional references.',
                },
              ] as const
            ).map((option) => {
              const selected = form.careerStage === option.id;
              return (
                <Grid item xs={12} sm={6} key={option.id}>
                  <Paper
                    elevation={0}
                    role="button"
                    tabIndex={0}
                    aria-pressed={selected}
                    onClick={() => setCareerStage(option.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setCareerStage(option.id);
                      }
                    }}
                    sx={{
                      p: 2.25,
                      borderRadius: 2,
                      cursor: 'pointer',
                      border: `2px solid ${selected ? JOIN.primary : JOIN.border}`,
                      bgcolor: selected ? JOIN.primarySoft : JOIN.card,
                      transition: 'border-color 160ms ease, background-color 160ms ease',
                      '&:hover': { borderColor: JOIN.primary },
                      height: '100%',
                    }}
                  >
                    <Stack spacing={0.75}>
                      <Typography fontWeight={800}>{option.title}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {option.body}
                      </Typography>
                    </Stack>
                  </Paper>
                </Grid>
              );
            })}
          </Grid>
        </Stack>
      );
    }

    if (activeStep === 1) {
      return (
        <Stack spacing={{ xs: 2, sm: 2.25 }}>
          <StepIssuesAlert />
          <Grid container spacing={fieldGridSpacing}>
            <Grid item xs={12} sm={6}><Field label="Phone" value={form.phone} onChange={(e) => setField('phone', e.target.value)} required error={fieldError('phone')} helperText={fieldHelper('phone')} /></Grid>
            <Grid item xs={12} sm={6}><Field label="Alternate phone" value={form.alternatePhone} onChange={(e) => setField('alternatePhone', e.target.value)} helperText="Optional" /></Grid>
            <Grid item xs={12} sm={6}><DateField label="Date of birth" size="medium" sx={fieldSx} value={form.dateOfBirth} onChange={(v) => setField('dateOfBirth', v)} disableFuture required error={fieldError('dateOfBirth')} helperText={fieldHelper('dateOfBirth')} /></Grid>
            <Grid item xs={12} sm={6}><OptionSelect label="Gender" value={form.gender} options={GENDER_OPTIONS} onChange={(v) => setField('gender', v)} required error={fieldError('gender')} helperText={fieldHelper('gender')} /></Grid>
            <Grid item xs={12} sm={6}><Field label="Father's name" value={form.fatherName} onChange={(e) => setField('fatherName', e.target.value)} required error={fieldError('fatherName')} helperText={fieldHelper('fatherName')} /></Grid>
            <Grid item xs={12} sm={6}><Field label="Mother's name" value={form.motherName} onChange={(e) => setField('motherName', e.target.value)} required error={fieldError('motherName')} helperText={fieldHelper('motherName')} /></Grid>
            <Grid item xs={12} sm={6}><OptionSelect label="Marital status" value={form.maritalStatus} options={MARITAL_OPTIONS} onChange={(v) => setField('maritalStatus', v)} required error={fieldError('maritalStatus')} helperText={fieldHelper('maritalStatus')} /></Grid>
            <Grid item xs={12} sm={6}><Field label="Spouse name" value={form.spouseName} onChange={(e) => setField('spouseName', e.target.value)} disabled={form.maritalStatus !== 'Married'} required={form.maritalStatus === 'Married'} error={fieldError('spouseName')} helperText={fieldHelper('spouseName', form.maritalStatus !== 'Married' ? 'Needed only if married' : undefined)} /></Grid>
            <Grid item xs={12} sm={6}><OptionSelect label="Blood group" value={form.bloodGroup} options={BLOOD_OPTIONS} onChange={(v) => setField('bloodGroup', v)} required error={fieldError('bloodGroup')} helperText={fieldHelper('bloodGroup')} /></Grid>
            <Grid item xs={12} sm={6}><OptionSelect label="Nationality" value={form.nationality} options={NATIONALITY_OPTIONS} onChange={(v) => setField('nationality', v)} required error={fieldError('nationality')} helperText={fieldHelper('nationality')} /></Grid>
            <Grid item xs={12} sm={6}><Field label="Current city" value={form.currentCity} onChange={(e) => setField('currentCity', e.target.value)} required error={fieldError('currentCity')} helperText={fieldHelper('currentCity')} /></Grid>
            <Grid item xs={12} sm={6}><Field label="Hometown" value={form.hometown} onChange={(e) => setField('hometown', e.target.value)} required error={fieldError('hometown')} helperText={fieldHelper('hometown')} /></Grid>
            <Grid item xs={12}><Field label="Languages known" value={form.languagesKnown} onChange={(e) => setField('languagesKnown', e.target.value)} placeholder="e.g. English, Hindi, Telugu" required error={fieldError('languagesKnown')} helperText={fieldHelper('languagesKnown')} /></Grid>
            <Grid item xs={12}><Field label="Current address" value={form.currentAddress} onChange={(e) => setField('currentAddress', e.target.value)} multiline minRows={2} required error={fieldError('currentAddress')} helperText={fieldHelper('currentAddress')} /></Grid>
            <Grid item xs={12}><Field label="Permanent address" value={form.permanentAddress} onChange={(e) => setField('permanentAddress', e.target.value)} multiline minRows={2} required error={fieldError('permanentAddress')} helperText={fieldHelper('permanentAddress')} /></Grid>
            <Grid item xs={12} sm={4}><Field label="Emergency contact name" value={form.emergencyContactName} onChange={(e) => setField('emergencyContactName', e.target.value)} required error={fieldError('emergencyContactName')} helperText={fieldHelper('emergencyContactName')} /></Grid>
            <Grid item xs={12} sm={4}><Field label="Emergency contact phone" value={form.emergencyContactPhone} onChange={(e) => setField('emergencyContactPhone', e.target.value)} required error={fieldError('emergencyContactPhone')} helperText={fieldHelper('emergencyContactPhone')} /></Grid>
            <Grid item xs={12} sm={4}><OptionSelect label="Emergency relation" value={form.emergencyContactRelation} options={RELATION_OPTIONS} onChange={(v) => setField('emergencyContactRelation', v)} required error={fieldError('emergencyContactRelation')} helperText={fieldHelper('emergencyContactRelation')} /></Grid>
          </Grid>
        </Stack>
      );
    }

    if (activeStep === 2) {
      return (
        <Stack spacing={{ xs: 2, sm: 2.25 }}>
          <StepIssuesAlert />
          <Grid container spacing={fieldGridSpacing}>
            {form.careerStage !== 'fresher' && (
              <Grid item xs={12} sm={6}>
                <Field
                  label="Total experience (years)"
                  value={form.totalExperienceYears}
                  onChange={(e) => setField('totalExperienceYears', e.target.value)}
                  inputProps={{ inputMode: 'decimal' }}
                  required
                  error={fieldError('totalExperienceYears')}
                  helperText={fieldHelper('totalExperienceYears')}
                />
              </Grid>
            )}
            <Grid item xs={12}><Field label="LinkedIn URL" value={form.linkedInUrl} onChange={(e) => setField('linkedInUrl', e.target.value)} helperText="Optional" /></Grid>
            <Grid item xs={12} sm={6}><Field label="Passport number" value={form.passportNumber} onChange={(e) => setField('passportNumber', e.target.value)} helperText="Optional" /></Grid>
            <Grid item xs={12} sm={6}><Field label="Driving licence number" value={form.drivingLicenseNumber} onChange={(e) => setField('drivingLicenseNumber', e.target.value)} helperText="Optional" /></Grid>
            {form.careerStage !== 'fresher' && (
              <>
                <Grid item xs={12} sm={4}><Field label="UAN number" value={form.uanNumber} onChange={(e) => setField('uanNumber', e.target.value)} helperText="Optional" /></Grid>
                <Grid item xs={12} sm={4}><Field label="PF number" value={form.pfNumber} onChange={(e) => setField('pfNumber', e.target.value)} helperText="Optional" /></Grid>
                <Grid item xs={12} sm={4}><Field label="ESI number" value={form.esiNumber} onChange={(e) => setField('esiNumber', e.target.value)} helperText="Optional" /></Grid>
              </>
            )}
          </Grid>
        </Stack>
      );
    }

    if (activeStep === 3) {
      return (
        <Stack spacing={{ xs: 2, sm: 2.25 }}>
          <StepIssuesAlert />
          {stepErrors.education ? (
            <Alert severity="warning" variant="outlined" sx={{ borderRadius: 2 }}>
              {stepErrors.education}
            </Alert>
          ) : null}
          {form.education.map((row, index) => (
            <RepeatCard key={`edu-${index}`} title={`Qualification ${index + 1}`}>
              <Stack spacing={2}>
                <Grid container spacing={fieldGridSpacing}>
                  <Grid item xs={12} sm={6}>
                    <OptionSelect
                      label="Degree / qualification"
                      value={row.qualification}
                      options={QUALIFICATION_OPTIONS}
                      onChange={(v) => updateEducation(index, 'qualification', v)}
                      required
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}><Field label="Institution" value={row.institution} onChange={(e) => updateEducation(index, 'institution', e.target.value)} required /></Grid>
                  <Grid item xs={12} sm={4}><Field label="Year of passing" value={row.yearOfPassing} onChange={(e) => updateEducation(index, 'yearOfPassing', e.target.value)} inputProps={{ inputMode: 'numeric', maxLength: 4 }} required /></Grid>
                  <Grid item xs={12} sm={4}><Field label="Percentage / CGPA" value={row.percentageOrCgpa} onChange={(e) => updateEducation(index, 'percentageOrCgpa', e.target.value)} required /></Grid>
                  <Grid item xs={12} sm={4}><Field label="Specialization" value={row.specialization} onChange={(e) => updateEducation(index, 'specialization', e.target.value)} helperText="Optional" /></Grid>
                </Grid>
                {form.education.length > 1 && (
                  <Button sx={OutlineButtonSx} onClick={() => setForm((c) => ({ ...c, education: c.education.filter((_, i) => i !== index) }))}>
                    Remove
                  </Button>
                )}
              </Stack>
            </RepeatCard>
          ))}
          <Button variant="outlined" sx={OutlineButtonSx} onClick={() => setForm((c) => ({ ...c, education: [...c.education, emptyEducation()] }))}>
            Add education
          </Button>
        </Stack>
      );
    }

    if (activeStep === 4) {
      return (
        <Stack spacing={{ xs: 2, sm: 2.25 }}>
          <StepIssuesAlert />
          {stepErrors.previousEmployment ? (
            <Alert severity="warning" variant="outlined" sx={{ borderRadius: 2 }}>
              {stepErrors.previousEmployment}
            </Alert>
          ) : null}
          <Typography variant="body2" color="text.secondary">
            Add jobs from latest to oldest. Put your most recent employer first, then earlier roles.
          </Typography>
          {form.previousEmployment.map((row, index) => (
            <RepeatCard
              key={`emp-${index}`}
              title={index === 0 ? 'Most recent employer' : `Earlier employer ${index}`}
            >
              <Stack spacing={2}>
                <Grid container spacing={fieldGridSpacing}>
                  <Grid item xs={12} sm={6}><Field label="Company name" value={row.companyName} onChange={(e) => updateEmployment(index, 'companyName', e.target.value)} required /></Grid>
                  <Grid item xs={12} sm={6}><Field label="Designation" value={row.designation} onChange={(e) => updateEmployment(index, 'designation', e.target.value)} required /></Grid>
                  <Grid item xs={12} sm={6}><DateField mode="month" label="From" size="medium" sx={fieldSx} value={row.fromDate} onChange={(v) => updateEmployment(index, 'fromDate', v)} max={row.toDate || undefined} disableFuture required /></Grid>
                  <Grid item xs={12} sm={6}><DateField mode="month" label="To" size="medium" sx={fieldSx} value={row.toDate} onChange={(v) => updateEmployment(index, 'toDate', v)} min={row.fromDate || undefined} disableFuture required /></Grid>
                </Grid>
                {form.previousEmployment.length > 1 && (
                  <Button sx={OutlineButtonSx} onClick={() => setForm((c) => ({ ...c, previousEmployment: c.previousEmployment.filter((_, i) => i !== index) }))}>
                    Remove
                  </Button>
                )}
              </Stack>
            </RepeatCard>
          ))}
          <Button variant="outlined" sx={OutlineButtonSx} onClick={() => setForm((c) => ({ ...c, previousEmployment: [...c.previousEmployment, emptyEmployment()] }))}>
            Add earlier employer
          </Button>
        </Stack>
      );
    }

    if (activeStep === 5) {
      return (
        <Stack spacing={{ xs: 2, sm: 2.25 }}>
          <StepIssuesAlert />
          {stepErrors.references ? (
            <Alert severity="warning" variant="outlined" sx={{ borderRadius: 2 }}>
              {stepErrors.references}
            </Alert>
          ) : null}
          <Typography variant="body2" color="text.secondary">
            Optional. Add a manager, HR, or team lead if you have one. You can skip this section and
            continue.
          </Typography>
          {form.references.map((row, index) => (
            <RepeatCard key={`ref-${index}`} title={`Professional reference ${index + 1}`}>
              <Stack spacing={2}>
                <Grid container spacing={fieldGridSpacing}>
                  <Grid item xs={12} sm={6}><Field label="Full name" value={row.name} onChange={(e) => updateReference(index, 'name', e.target.value)} helperText="Optional" /></Grid>
                  <Grid item xs={12} sm={6}>
                    <OptionSelect
                      label="Professional relation"
                      value={row.relation}
                      options={REFERENCE_RELATION_OPTIONS}
                      onChange={(v) => updateReference(index, 'relation', v)}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}><Field label="Phone" value={row.phone} onChange={(e) => updateReference(index, 'phone', e.target.value)} helperText="Optional" /></Grid>
                  <Grid item xs={12} sm={6}><Field label="Email" type="email" value={row.email} onChange={(e) => updateReference(index, 'email', e.target.value)} helperText="Optional" /></Grid>
                  <Grid item xs={12} sm={6}><Field label="Organization" value={row.organization} onChange={(e) => updateReference(index, 'organization', e.target.value)} helperText="Optional" /></Grid>
                  <Grid item xs={12} sm={6}><Field label="Designation" value={row.designation} onChange={(e) => updateReference(index, 'designation', e.target.value)} helperText="Optional" /></Grid>
                  <Grid item xs={12} sm={8}><Field label="Address" value={row.address} onChange={(e) => updateReference(index, 'address', e.target.value)} helperText="Optional" /></Grid>
                  <Grid item xs={12} sm={4}><Field label="Years known" value={row.yearsKnown} onChange={(e) => updateReference(index, 'yearsKnown', e.target.value)} inputProps={{ inputMode: 'numeric' }} helperText="Optional" /></Grid>
                </Grid>
                {form.references.length > 1 && (
                  <Button sx={OutlineButtonSx} onClick={() => setForm((c) => ({ ...c, references: c.references.filter((_, i) => i !== index) }))}>
                    Remove
                  </Button>
                )}
              </Stack>
            </RepeatCard>
          ))}
          <Button variant="outlined" sx={OutlineButtonSx} onClick={() => setForm((c) => ({ ...c, references: [...c.references, emptyReference()] }))}>
            Add professional reference
          </Button>
        </Stack>
      );
    }

    if (activeStep === 6) {
      return (
        <Stack spacing={{ xs: 2, sm: 2.25 }}>
          <StepIssuesAlert />
          <Grid container spacing={fieldGridSpacing}>
            <Grid item xs={12} sm={6}><Field label="Account holder name" value={form.bankAccountHolderName} onChange={(e) => setField('bankAccountHolderName', e.target.value)} required error={fieldError('bankAccountHolderName')} helperText={fieldHelper('bankAccountHolderName')} /></Grid>
            <Grid item xs={12} sm={6}><Field label="Bank name" value={form.bankName} onChange={(e) => setField('bankName', e.target.value)} required error={fieldError('bankName')} helperText={fieldHelper('bankName')} /></Grid>
            <Grid item xs={12} sm={6}><Field label="Account number" value={form.bankAccountNumber} onChange={(e) => setField('bankAccountNumber', e.target.value)} required error={fieldError('bankAccountNumber')} helperText={fieldHelper('bankAccountNumber')} /></Grid>
            <Grid item xs={12} sm={6}><Field label="IFSC" value={form.bankIfsc} onChange={(e) => setField('bankIfsc', e.target.value.toUpperCase())} required error={fieldError('bankIfsc')} helperText={fieldHelper('bankIfsc')} /></Grid>
            <Grid item xs={12}><Field label="Branch" value={form.bankBranch} onChange={(e) => setField('bankBranch', e.target.value)} required error={fieldError('bankBranch')} helperText={fieldHelper('bankBranch')} /></Grid>
          </Grid>
        </Stack>
      );
    }

    if (activeStep === documentsStepIndex) {
      const checklist = documentsQuery.data;
      if (documentsQuery.isPending) {
        return (
          <Stack alignItems="center" py={2}>
            <CircularProgress size={24} />
          </Stack>
        );
      }

      const idDocuments = (checklist?.documents || []).filter(
        (doc) => doc.documentType !== NDNC_SIGNATURE_TYPE,
      );
      const idRequired = idDocuments.filter((doc) => doc.required);
      const idUploaded = idRequired.filter(
        (doc) => doc.status !== 'Missing' && doc.status !== 'Re-upload Required',
      ).length;

      return (
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            Upload PDF, JPG, or PNG files up to 5 MB. Aadhaar covers address, so no separate address
            proof is needed. Bank proof can be a cancelled cheque, passbook, or statement. If you
            cannot upload bank proof, education certificate, relieving letter, or experience letter,
            choose Skip and write the reason. Resume is optional. Relieving and experience letters
            are needed only if you are not a fresher. NDNC signature is collected on the next step.
          </Typography>
          {checklist && (
            <Typography variant="body2" fontWeight={600} role="status" aria-atomic="true">
              {idUploaded} of {idRequired.length} identity documents ready
            </Typography>
          )}
          {idDocuments.map((doc) => {
            const busy = uploadingType === doc.documentType && uploadDocument.isPending;
            const deleting = deletingType === doc.documentType && deleteDocument.isPending;
            const skipping = skippingType === doc.documentType && skipDocument.isPending;
            return (
              <DocumentPreviewCard
                key={`${doc.documentType}-${doc.version}-${doc.status}`}
                doc={doc}
                accessToken={accessToken}
                busy={busy}
                deleting={deleting}
                skipping={skipping}
                onUpload={(file) => {
                  setUploadingType(doc.documentType);
                  uploadDocument.mutate({ documentType: doc.documentType, file });
                }}
                onDelete={() => {
                  setDeletingType(doc.documentType);
                  deleteDocument.mutate(doc.documentType);
                }}
                onSkip={
                  doc.allowSkip
                    ? (reason) => {
                        setSkippingType(doc.documentType);
                        skipDocument.mutate({ documentType: doc.documentType, reason });
                      }
                    : undefined
                }
              />
            );
          })}
        </Stack>
      );
    }

    if (activeStep === policiesStepIndex) {
      const policyState = policiesQuery.data;
      if (policiesQuery.isPending) {
        return (
          <Stack alignItems="center" py={2}>
            <CircularProgress size={24} />
          </Stack>
        );
      }

      const handbookPolicies = (policyState?.policies || []).filter(
        (policy) => policy.policyId !== NDNC_POLICY_ID,
      );
      const handbookAccepted = handbookPolicies.filter((policy) => policy.acknowledged).length;

      return (
        <Stack spacing={2.5}>
          <Typography variant="body2" color="text.secondary">
            Read each workplace policy in full, then accept it. NDNC and your signature come on the
            next step.
          </Typography>
          {policyState && (
            <Typography variant="body2" fontWeight={600} role="status" aria-atomic="true">
              {handbookAccepted} of {handbookPolicies.length} workplace policies accepted
            </Typography>
          )}
          {handbookPolicies.map((policy) => {
            const busy = ackingPolicyId === policy.policyId && acknowledgePolicy.isPending;
            return (
              <Paper
                key={`${policy.policyId}-${policy.version}`}
                elevation={0}
                sx={{
                  p: 2.25,
                  borderRadius: 2,
                  border: `1px solid ${policy.acknowledged ? tokens.success : JOIN.border}`,
                  bgcolor: policy.acknowledged ? tokens.successSoft : JOIN.card,
                }}
              >
                <Stack spacing={1.5}>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                    <Typography fontWeight={700}>{policy.title}</Typography>
                    <Chip
                      size="small"
                      color={policy.acknowledged ? 'success' : 'default'}
                      label={policy.acknowledged ? 'Accepted' : 'Pending'}
                      role="status"
                    />
                    <Typography variant="caption" color="text.secondary">
                      Version {policy.version}
                    </Typography>
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    {policy.summary}
                  </Typography>
                  <Box
                    sx={{
                      maxHeight: 180,
                      overflow: 'auto',
                      p: 1.5,
                      borderRadius: 1.5,
                      bgcolor: tokens.input,
                      border: `1px solid ${JOIN.border}`,
                      whiteSpace: 'pre-wrap',
                      typography: 'body2',
                      color: JOIN.ink,
                    }}
                  >
                    {policy.body}
                  </Box>
                  <Button
                    variant={policy.acknowledged ? 'outlined' : 'contained'}
                    disabled={policy.acknowledged || busy}
                    sx={policy.acknowledged ? OutlineButtonSx : PrimaryButtonSx}
                    onClick={() => {
                      setAckingPolicyId(policy.policyId);
                      acknowledgePolicy.mutate(policy.policyId);
                    }}
                  >
                    {busy ? 'Saving…' : policy.acknowledged ? 'Accepted' : 'I accept this policy'}
                  </Button>
                </Stack>
              </Paper>
            );
          })}
        </Stack>
      );
    }

    if (activeStep === ndncStepIndex) {
      const policyState = policiesQuery.data;
      const checklist = documentsQuery.data;
      if (policiesQuery.isPending || documentsQuery.isPending) {
        return (
          <Stack alignItems="center" py={2}>
            <CircularProgress size={24} />
          </Stack>
        );
      }

      const ndncPolicy = (policyState?.policies || []).find(
        (policy) => policy.policyId === NDNC_POLICY_ID,
      );
      const signatureDoc = (checklist?.documents || []).find(
        (doc) => doc.documentType === NDNC_SIGNATURE_TYPE,
      );
      const signatureReady = Boolean(
        signatureDoc &&
          signatureDoc.status !== 'Missing' &&
          signatureDoc.status !== 'Re-upload Required',
      );
      const ndncBusy =
        ackingPolicyId === NDNC_POLICY_ID && acknowledgePolicy.isPending;
      const signatureBusy =
        uploadingType === NDNC_SIGNATURE_TYPE && uploadDocument.isPending;
      const signatureDeleting =
        deletingType === NDNC_SIGNATURE_TYPE && deleteDocument.isPending;
      const canConfirmDeclaration =
        Boolean(policyState?.allPoliciesAcknowledged) && signatureReady;

      return (
        <Stack spacing={2.5}>
          <Typography variant="body2" color="text.secondary">
            Read the confidentiality and NDNC rules, accept them, then upload a clear image or scan
            of your signature. That file is your signed NDNC acknowledgement for HR.
          </Typography>

          {ndncPolicy && (
            <Paper
              elevation={0}
              sx={{
                p: 2.25,
                borderRadius: 2,
                border: `1px solid ${ndncPolicy.acknowledged ? tokens.success : JOIN.border}`,
                bgcolor: ndncPolicy.acknowledged ? tokens.successSoft : JOIN.card,
              }}
            >
              <Stack spacing={1.5}>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                  <Typography fontWeight={700}>{ndncPolicy.title}</Typography>
                  <Chip
                    size="small"
                    color={ndncPolicy.acknowledged ? 'success' : 'default'}
                    label={ndncPolicy.acknowledged ? 'Accepted' : 'Pending'}
                    role="status"
                  />
                  <Typography variant="caption" color="text.secondary">
                    Version {ndncPolicy.version}
                  </Typography>
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  {ndncPolicy.summary}
                </Typography>
                <Box
                  sx={{
                    maxHeight: 220,
                    overflow: 'auto',
                    p: 1.5,
                    borderRadius: 1.5,
                    bgcolor: tokens.input,
                    border: `1px solid ${JOIN.border}`,
                    whiteSpace: 'pre-wrap',
                    typography: 'body2',
                    color: JOIN.ink,
                  }}
                >
                  {ndncPolicy.body}
                </Box>
                <Button
                  variant={ndncPolicy.acknowledged ? 'outlined' : 'contained'}
                  disabled={ndncPolicy.acknowledged || ndncBusy}
                  sx={ndncPolicy.acknowledged ? OutlineButtonSx : PrimaryButtonSx}
                  onClick={() => {
                    setAckingPolicyId(NDNC_POLICY_ID);
                    acknowledgePolicy.mutate(NDNC_POLICY_ID);
                  }}
                >
                  {ndncBusy
                    ? 'Saving…'
                    : ndncPolicy.acknowledged
                      ? 'NDNC accepted'
                      : 'I accept the NDNC and confidentiality rules'}
                </Button>
              </Stack>
            </Paper>
          )}

          {signatureDoc && (
            <DocumentPreviewCard
              key={`${signatureDoc.documentType}-${signatureDoc.version}-${signatureDoc.status}`}
              doc={{
                ...signatureDoc,
                label: 'Your signature for NDNC',
              }}
              accessToken={accessToken}
              busy={signatureBusy}
              deleting={signatureDeleting}
              onUpload={(file) => {
                setUploadingType(NDNC_SIGNATURE_TYPE);
                uploadDocument.mutate({ documentType: NDNC_SIGNATURE_TYPE, file });
              }}
              onDelete={() => {
                setDeletingType(NDNC_SIGNATURE_TYPE);
                deleteDocument.mutate(NDNC_SIGNATURE_TYPE);
              }}
            />
          )}

          <Paper
            elevation={0}
            sx={{
              p: 2.25,
              borderRadius: 2,
              border: `1px solid ${policyState?.declaration.accepted ? tokens.success : JOIN.border}`,
              bgcolor: policyState?.declaration.accepted ? tokens.successSoft : tokens.warningSoft,
            }}
          >
            <Stack spacing={1.5}>
              <Typography fontWeight={700}>
                {policyState?.declaration.title || 'Joining declaration'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Version {policyState?.declaration.version}
              </Typography>
              <Box
                sx={{
                  whiteSpace: 'pre-wrap',
                  typography: 'body2',
                  color: JOIN.ink,
                }}
              >
                {policyState?.declaration.body}
              </Box>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={declarationChecked || Boolean(policyState?.declaration.accepted)}
                    disabled={
                      !canConfirmDeclaration ||
                      Boolean(policyState?.declaration.accepted) ||
                      acceptDeclaration.isPending
                    }
                    onChange={(event) => setDeclarationChecked(event.target.checked)}
                  />
                }
                label="I confirm this declaration is true and complete"
              />
              {!canConfirmDeclaration && (
                <Typography variant="caption" color="text.secondary">
                  Accept every workplace policy, accept NDNC, and upload your signature before you
                  can confirm the declaration.
                </Typography>
              )}
              <Button
                variant="contained"
                sx={PrimaryButtonSx}
                disabled={
                  !canConfirmDeclaration ||
                  Boolean(policyState?.declaration.accepted) ||
                  !declarationChecked ||
                  acceptDeclaration.isPending
                }
                onClick={() => acceptDeclaration.mutate()}
              >
                {acceptDeclaration.isPending
                  ? 'Saving…'
                  : policyState?.declaration.accepted
                    ? 'Declaration accepted'
                    : 'Accept declaration'}
              </Button>
            </Stack>
          </Paper>
        </Stack>
      );
    }

    const readiness = readinessQuery.data;
    if (readinessQuery.isPending) {
      return (
        <Stack alignItems="center" py={2}>
          <CircularProgress size={24} />
        </Stack>
      );
    }

    const reviewRows = [
      {
        key: 'form',
        title: 'Form details',
        ready: Boolean(readiness?.form.ready),
        detail: readiness?.form.ready
          ? 'Personal, work, and bank details look complete.'
          : `Still needed: ${(readiness?.form.issues || [])
              .map((issue) => FORM_ISSUE_LABELS[issue] || issue)
              .join(', ')}.`,
      },
      {
        key: 'documents',
        title: 'Documents',
        ready: Boolean(readiness?.documents.ready),
        detail: readiness?.documents.ready
          ? `${readiness.documents.uploadedCount} of ${readiness.documents.requiredCount} required files uploaded.`
          : `${readiness?.documents.uploadedCount || 0} of ${readiness?.documents.requiredCount || 0} required files ready. Fix missing or re-upload items.`,
      },
      {
        key: 'policies',
        title: 'Policies, NDNC, and declaration',
        ready: Boolean(readiness?.policies.ready),
        detail: readiness?.policies.ready
          ? 'Workplace policies, NDNC, and the joining declaration are accepted.'
          : `${readiness?.policies.acknowledgedCount || 0} of ${readiness?.policies.requiredCount || 0} policies accepted${
              readiness?.policies.declarationAccepted ? '' : ', declaration still pending'
            }. Upload your NDNC signature on the NDNC step if it is still missing.`,
      },
    ];

    return (
      <Stack spacing={2.5}>
        {readiness?.onboardingStatus === 'Corrections Required' && (
          <Alert severity="warning" sx={{ borderRadius: 2 }}>
            HR asked for onboarding corrections
            {readiness.packageCorrectionReason
              ? `: ${readiness.packageCorrectionReason}`
              : '.'}{' '}
            Fix the items below, then submit again.
          </Alert>
        )}
        {readiness?.alreadySubmitted ? (
          <Alert severity="success" sx={{ borderRadius: 2 }}>
            {readiness.onboardingStatus === 'Completed'
              ? 'Onboarding approved. HR has completed your review.'
              : `Onboarding submitted${
                  readiness.packageSubmittedAt
                    ? ` on ${new Date(readiness.packageSubmittedAt).toLocaleString()}`
                    : ''
                }. HR will review it next. A second submit does not create another record.`}
          </Alert>
        ) : readiness?.onboardingStatus !== 'Corrections Required' ? (
          <Typography variant="body2" color="text.secondary">
            Confirm each part below is complete, then submit your onboarding once. You can go back to
            fix anything that is still pending.
          </Typography>
        ) : null}

        {reviewRows.map((row) => (
          <Paper
            key={row.key}
            elevation={0}
            sx={{
              p: 2.25,
              borderRadius: 2,
              border: `1px solid ${row.ready ? tokens.success : JOIN.border}`,
              bgcolor: row.ready ? tokens.successSoft : JOIN.card,
            }}
          >
            <Stack direction="row" spacing={1.5} alignItems="flex-start" justifyContent="space-between">
              <Box>
                <Typography fontWeight={700}>{row.title}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  {row.detail}
                </Typography>
              </Box>
              <Chip
                size="small"
                color={row.ready ? 'success' : 'warning'}
                label={row.ready ? 'Ready' : 'Pending'}
                role="status"
              />
            </Stack>
          </Paper>
        ))}

        <Button
          variant="contained"
          sx={PrimaryButtonSx}
          disabled={
            Boolean(readiness?.alreadySubmitted) ||
            !readiness?.ready ||
            submitPackage.isPending
          }
          onClick={() => submitPackage.mutate()}
        >
          {submitPackage.isPending
            ? 'Submitting…'
            : readiness?.alreadySubmitted
              ? 'Already submitted'
              : readiness?.ready
                ? 'Submit onboarding'
                : 'Finish pending items first'}
        </Button>
      </Stack>
    );
  };

  const collectGateErrors = (stepIndex: number): Record<string, string> => {
    if (stepIndex <= 5) return collectStepErrors(stepIndex, form);

    if (stepIndex === documentsStepIndex) {
      const checklist = documentsQuery.data;
      const idDocs = (checklist?.documents || []).filter(
        (doc) => doc.documentType !== NDNC_SIGNATURE_TYPE,
      );
      const required = idDocs.filter((doc) => doc.required);
      const missing = required.filter(
        (doc) => doc.status === 'Missing' || doc.status === 'Re-upload Required',
      );
      if (missing.length) {
        const only = missing.length === 1 ? missing[0] : null;
        return {
          documents:
            only
              ? only.allowSkip
                ? `Upload ${only.label.toLowerCase()}, or skip it with a reason.`
                : 'Upload the missing document to continue.'
              : `Upload or skip ${missing.length} remaining documents to continue.`,
        };
      }
      return {};
    }

    if (stepIndex === policiesStepIndex) {
      const policyState = policiesQuery.data;
      const handbook = (policyState?.policies || []).filter(
        (policy) => policy.policyId !== NDNC_POLICY_ID,
      );
      const pending = handbook.filter((policy) => !policy.acknowledged);
      if (pending.length) {
        return {
          policies:
            pending.length === 1
              ? 'Accept the remaining policy to continue.'
              : `Accept ${pending.length} remaining policies to continue.`,
        };
      }
      return {};
    }

    if (stepIndex === ndncStepIndex) {
      const policyState = policiesQuery.data;
      const checklist = documentsQuery.data;
      const ndncPolicy = (policyState?.policies || []).find(
        (policy) => policy.policyId === NDNC_POLICY_ID,
      );
      const signatureDoc = (checklist?.documents || []).find(
        (doc) => doc.documentType === NDNC_SIGNATURE_TYPE,
      );
      const signatureReady = Boolean(
        signatureDoc &&
          signatureDoc.status !== 'Missing' &&
          signatureDoc.status !== 'Re-upload Required',
      );
      const errors: Record<string, string> = {};
      if (!ndncPolicy?.acknowledged) errors.ndnc = 'Accept the NDNC rules to continue.';
      if (!signatureReady) errors.signature = 'Upload your NDNC signature to continue.';
      if (!policyState?.declaration?.accepted) {
        errors.declaration = 'Confirm the joining declaration to continue.';
      }
      return errors;
    }

    return {};
  };

  const completedVisibleCount = readinessQuery.data?.alreadySubmitted
    ? visibleSteps.length
    : visibleSteps.filter((label) => completedSteps.includes(STEPS.indexOf(label))).length;
  const progressValue = (completedVisibleCount / Math.max(visibleSteps.length, 1)) * 100;

  const goNextSection = async () => {
    // Only the active section is gated. Later steps are never validated here.
    const errors = collectGateErrors(activeStep);
    if (Object.keys(errors).length) {
      setStepErrors(errors);
      toast.error(missingFieldsSummary(errors));
      window.requestAnimationFrame(() => {
        document
          .getElementById('join-step-issues')
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }
    setStepErrors({});
    setAdvancing(true);
    try {
      if (activeStep <= bankStepIndex) {
        await saveForm.mutateAsync(activeStep);
        // Freshers never see work/references; mark those canonical steps done for HR progress.
        if (activeStep === 0 && form.careerStage === 'fresher') {
          const hidden = FRESHER_HIDDEN_STEPS.map((label) => STEPS.indexOf(label)).filter(
            (index) => index >= 0 && !completedSteps.includes(index),
          );
          for (const index of hidden) {
            const draft = await markJoinStepComplete(accessToken, index);
            applyProgressDraft(draft);
          }
        }
      } else if (activeStep < reviewStepIndex) {
        const draft = await markJoinStepComplete(accessToken, activeStep);
        applyProgressDraft(draft);
        toast.success('Section complete');
      }
      if (activeStep === reviewStepIndex - 1) {
        queryClient.invalidateQueries({ queryKey: ['join-readiness', accessToken] });
      }
      // For freshers, jump past work history and references.
      const currentVisible = visibleSteps.indexOf(STEPS[activeStep]);
      const nextLabel = visibleSteps[currentVisible + 1];
      if (nextLabel) setActiveStep(STEPS.indexOf(nextLabel));
    } catch {
      // saveForm.onError already shows a short toast; stay on this section
    } finally {
      setAdvancing(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: JOIN.bg,
        backgroundImage:
          `radial-gradient(ellipse at top, ${tokens.goldSoft}, transparent 55%), linear-gradient(180deg, ${tokens.bg} 0%, ${tokens.panel} 100%)`,
        px: { xs: 2, sm: 2.5, md: 4 },
        py: { xs: 2, sm: 3, md: 6 },
        pb: { xs: 4, md: 6 },
      }}
    >
      <Box sx={{ maxWidth: 920, mx: 'auto', width: '100%' }}>
        <Stack
          direction="row"
          spacing={1.5}
          alignItems="center"
          justifyContent="space-between"
          mb={{ xs: 2, md: 2.5 }}
          flexWrap="wrap"
          useFlexGap
        >
          <Box>
            <Typography
              variant="h4"
              sx={{
                fontWeight: 800,
                color: JOIN.primary,
                letterSpacing: '-0.02em',
                textWrap: 'balance',
                lineHeight: 1.15,
              }}
            >
              Team RW
            </Typography>
            <Typography variant="body2" sx={{ color: JOIN.muted, mt: 0.4 }}>
              Secure employee joining portal
            </Typography>
          </Box>
          <Chip
            icon={<LockOutlinedIcon sx={{ fontSize: 16 }} />}
            label="Private invitation"
            sx={{
              bgcolor: JOIN.primarySoft,
              color: JOIN.primaryDark,
              fontWeight: 600,
              borderRadius: 2,
            }}
          />
        </Stack>

        <Paper elevation={0} sx={cardSx}>
          {!token && (
            <Alert severity="error" sx={{ borderRadius: 2 }}>
              This invitation link cannot be used.
            </Alert>
          )}

          {token && isPending && (
            <Stack alignItems="center" spacing={2} py={4}>
              <CircularProgress size={28} sx={{ color: JOIN.primary }} />
              <Typography sx={{ color: JOIN.muted }}>Checking your invitation…</Typography>
            </Stack>
          )}

          {token && !isPending && data?.valid && (
            <Stack spacing={{ xs: 2, md: 3 }}>
              <Box>
                <Typography
                  variant="h5"
                  sx={{
                    fontWeight: 800,
                    color: JOIN.ink,
                    letterSpacing: '-0.01em',
                    fontSize: { xs: '1.35rem', md: '1.5rem' },
                  }}
                >
                  Hello, {data.firstName}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{ color: JOIN.muted, mt: 0.75, maxWidth: 62 * 8, lineHeight: 1.5 }}
                >
                  Complete each section carefully. Your answers stay on this phone or laptop if you
                  refresh. Use Start fresh only if you want a blank form.
                </Typography>
              </Box>

              {!showForm && verified && (
                <Stack alignItems="center" spacing={2} py={3}>
                  <CircularProgress size={28} sx={{ color: JOIN.primary }} />
                  <Typography sx={{ color: JOIN.muted }}>Opening your joining form…</Typography>
                </Stack>
              )}

              {!showForm && !verified && (
                <Paper
                  elevation={0}
                  sx={{
                    p: { xs: 2.5, md: 3 },
                    borderRadius: 2,
                    bgcolor: JOIN.primarySoft,
                    border: `1px solid ${JOIN.border}`,
                  }}
                >
                  <Stack spacing={2.25}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <VerifiedOutlinedIcon sx={{ color: JOIN.primary }} aria-hidden="true" />
                      <Typography fontWeight={700} color={JOIN.ink}>
                        Verify your email
                      </Typography>
                    </Stack>
                    <Typography variant="body2" sx={{ color: JOIN.muted }}>
                      We will send a one-time code to {data.maskedEmail}. Enter that code to confirm
                      this invitation is yours.
                    </Typography>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                      <Button
                        variant="contained"
                        sx={PrimaryButtonSx}
                        onClick={() => sendOtp.mutate()}
                        disabled={sendOtp.isPending}
                      >
                        {sendOtp.isPending ? 'Sending…' : otpSent ? 'Resend code' : 'Send verification code'}
                      </Button>
                    </Stack>
                    {(otpSent || statusMessage) && (
                      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'flex-start' }}>
                        <Field
                          label="6-digit code"
                          value={code}
                          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          inputProps={{ inputMode: 'numeric', maxLength: 6, 'aria-label': '6-digit verification code' }}
                          sx={{ ...fieldSx, maxWidth: { sm: 220 } }}
                        />
                        <Button
                          variant="outlined"
                          sx={{ ...OutlineButtonSx, mt: { sm: 0.5 } }}
                          onClick={() => verifyOtp.mutate()}
                          disabled={verifyOtp.isPending || code.trim().length !== 6}
                        >
                          {verifyOtp.isPending ? 'Checking…' : 'Verify email'}
                        </Button>
                      </Stack>
                    )}
                  </Stack>
                </Paper>
              )}

              {showForm && (
                <>
                  <Alert
                    icon={<VerifiedOutlinedIcon fontSize="inherit" />}
                    severity="success"
                    sx={{
                      borderRadius: 2,
                      bgcolor: tokens.successSoft,
                      border: `1px solid ${tokens.success}`,
                      py: { xs: 0.75, md: 1 },
                      '& .MuiAlert-message': { lineHeight: 1.45 },
                    }}
                  >
                    Email verified. Your typing is kept on this device if you refresh or lose
                    internet. Use Save draft to store it on our side too.
                  </Alert>

                  {formQuery.isPending ? (
                    <Stack alignItems="center" py={3}>
                      <CircularProgress size={24} sx={{ color: JOIN.primary }} />
                    </Stack>
                  ) : (
                    <Stack spacing={{ xs: 2, md: 3 }}>
                      <Box>
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          mb={1}
                          gap={1}
                          flexWrap="wrap"
                        >
                          <Typography variant="caption" sx={{ color: JOIN.muted, fontWeight: 600 }}>
                            {completedVisibleCount} of {visibleSteps.length} sections done
                          </Typography>
                          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                            {(localSavedAt || savedAt) && (
                              <Typography variant="caption" sx={{ color: JOIN.muted }}>
                                Kept on this device
                                {localSavedAt
                                  ? ` · ${new Date(localSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                                  : ''}
                              </Typography>
                            )}
                            <Typography variant="caption" sx={{ color: JOIN.primary, fontWeight: 700 }}>
                              {Math.round(progressValue)}% complete
                            </Typography>
                          </Stack>
                        </Stack>
                        <LinearProgress
                          variant="determinate"
                          value={progressValue}
                          aria-label="Joining form progress"
                          sx={{
                            height: 8,
                            borderRadius: 999,
                            bgcolor: JOIN.primarySoft,
                            mb: 2,
                            '& .MuiLinearProgress-bar': {
                              borderRadius: 999,
                              bgcolor: JOIN.primary,
                            },
                          }}
                        />
                        <Stepper
                          activeStep={Math.max(0, visibleSteps.indexOf(STEPS[activeStep]))}
                          alternativeLabel
                          sx={{
                            display: { xs: 'none', md: 'flex' },
                            '& .MuiStepIcon-root.Mui-active, & .MuiStepIcon-root.Mui-completed': {
                              color: JOIN.primary,
                            },
                            '& .MuiStepLabel-label': {
                              typography: 'caption',
                              fontWeight: 600,
                              color: JOIN.muted,
                            },
                            '& .MuiStepLabel-label.Mui-active': { color: JOIN.ink },
                            '& .MuiStepLabel-label.Mui-completed': { color: JOIN.ink },
                          }}
                        >
                          {visibleSteps.map((label) => {
                            const canonicalIndex = STEPS.indexOf(label);
                            return (
                              <Step
                                key={label}
                                completed={
                                  completedSteps.includes(canonicalIndex) ||
                                  Boolean(readinessQuery.data?.alreadySubmitted)
                                }
                              >
                                <StepLabel>{label}</StepLabel>
                              </Step>
                            );
                          })}
                        </Stepper>
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          spacing={1}
                          sx={{ display: { md: 'none' }, mt: 0.5 }}
                        >
                          <Typography variant="subtitle1" fontWeight={700} sx={{ color: JOIN.ink }}>
                            {STEPS[activeStep]}
                          </Typography>
                          <Button
                            size="small"
                            variant="text"
                            onClick={() => setStartFreshOpen(true)}
                            sx={{ color: JOIN.muted, textTransform: 'none', fontWeight: 600, minHeight: 40 }}
                          >
                            Start fresh
                          </Button>
                        </Stack>
                        <Box sx={{ display: { xs: 'none', md: 'flex' }, justifyContent: 'flex-end', mt: 1 }}>
                          <Button
                            size="small"
                            variant="text"
                            onClick={() => setStartFreshOpen(true)}
                            sx={{ color: JOIN.muted, textTransform: 'none', fontWeight: 600 }}
                          >
                            Start fresh
                          </Button>
                        </Box>
                      </Box>

                      <Divider sx={{ borderColor: JOIN.border }} />

                      <Box sx={{ pb: { xs: 0.5, md: 1 } }}>
                        <Typography
                          variant="h6"
                          sx={{
                            fontWeight: 800,
                            color: JOIN.ink,
                            mb: 0.5,
                            display: { xs: 'none', md: 'block' },
                          }}
                        >
                          {STEPS[activeStep]}
                        </Typography>
                        <Typography
                          variant="body2"
                          sx={{ color: JOIN.muted, mb: { xs: 2, md: 2.5 }, lineHeight: 1.5 }}
                        >
                          {STEP_HELP[STEPS[activeStep]]}
                        </Typography>
                        {renderStep()}
                      </Box>

                      <Divider sx={{ borderColor: JOIN.border, my: { xs: 0.25, md: 0.5 } }} />

                      <Box
                        sx={{
                          width: '100%',
                          pt: { xs: 0.5, md: 1 },
                          pb: { xs: 0.5, md: 0.5 },
                        }}
                      >
                        <Stack
                          direction={{ xs: 'column', sm: 'row' }}
                          spacing={{ xs: 1.25, sm: 1.5 }}
                          justifyContent="space-between"
                          alignItems={{ xs: 'stretch', sm: 'center' }}
                        >
                          <Button
                            variant="outlined"
                            sx={{ ...OutlineButtonSx, width: { xs: '100%', sm: 'auto' } }}
                            disabled={activeStep === 0 || visibleSteps.indexOf(STEPS[activeStep]) <= 0}
                            onClick={() => goToAdjacentVisibleStep(-1)}
                          >
                            Back
                          </Button>
                          <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            spacing={1.25}
                            sx={{ width: { xs: '100%', sm: 'auto' } }}
                          >
                            {!hideDraftSave && (
                              <Button
                                variant="outlined"
                                sx={{ ...OutlineButtonSx, width: { xs: '100%', sm: 'auto' } }}
                                onClick={() => saveForm.mutate(undefined)}
                                disabled={saveForm.isPending || advancing || !form.phone.trim()}
                              >
                                {saveForm.isPending && !advancing ? 'Saving…' : 'Save draft'}
                              </Button>
                            )}
                            {activeStep < reviewStepIndex ? (
                              <Button
                                variant="contained"
                                sx={{ ...PrimaryButtonSx, width: { xs: '100%', sm: 'auto' } }}
                                onClick={() => {
                                  void goNextSection();
                                }}
                                disabled={advancing || saveForm.isPending}
                              >
                                {advancing ? 'Saving…' : 'Next section'}
                              </Button>
                            ) : (
                              <Typography
                                variant="body2"
                                sx={{ color: JOIN.muted, alignSelf: { sm: 'center' }, py: 1 }}
                              >
                                {readinessQuery.data?.alreadySubmitted
                                  ? 'Onboarding submitted. HR review comes next.'
                                  : 'Submit only when form, documents, and policies are ready.'}
                              </Typography>
                            )}
                          </Stack>
                        </Stack>
                        {savedAt && (
                          <Typography variant="caption" sx={{ color: JOIN.muted, display: 'block', mt: 1.5 }}>
                            Last saved {new Date(savedAt).toLocaleString()}
                          </Typography>
                        )}
                      </Box>
                    </Stack>
                  )}
                </>
              )}

              {statusMessage && (
                <Alert severity="info" sx={{ borderRadius: 2 }}>
                  {statusMessage}
                </Alert>
              )}
              {actionError && (
                <Alert severity="error" role="alert" sx={{ borderRadius: 2 }}>
                  {errorMessage(actionError)}
                </Alert>
              )}
            </Stack>
          )}

          {token && !isPending && refused && (
            <Alert severity="error" sx={{ borderRadius: 2 }}>
              This invitation link cannot be used.
            </Alert>
          )}
        </Paper>
      </Box>

      <ConfirmDialog
        open={startFreshOpen}
        title="Start fresh?"
        description="This clears the form on this device so you can begin again. It does not delete files you already uploaded."
        confirmLabel="Start fresh"
        tone="danger"
        onClose={() => setStartFreshOpen(false)}
        onConfirm={confirmStartFresh}
      />
    </Box>
  );
};

export default Join;
