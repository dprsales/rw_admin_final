import React, { useEffect, useState } from 'react';
import DateField from '../../Components/Inputs/DateField';
import {
  Autocomplete,
  Badge,
  Box,
  Button,
  Chip,
  Divider,
  Drawer,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import FilterListIcon from '@mui/icons-material/FilterList';
import CloseIcon from '@mui/icons-material/Close';
import { tokens } from '../../Theme/tokens';
import {
  CRM_SOURCE_LABEL,
  SERVICE_LABEL,
  STAGE_GROUPS,
  STAGE_HINT,
  STAGE_LABEL,
  STAGE_OPTIONS,
  TEMPERATURE_LABEL,
  TEMPERATURE_OPTIONS,
  type KrisahStatus,
} from './Leads';
import {
  CRM_SOURCE_TONE,
  STAGE_TONE,
  TEMPERATURE_TONE,
  type ChipTone,
} from './leadChips';

/**
 * Shared lead filters: one Filters button, a side panel with grouped fields,
 * and removable chips for what is on. Used by admin Leads and the Sales Mandate tab.
 * Every field filters on the server, so counts and pages stay right.
 */

export type LeadFilterField =
  | 'owner'
  | 'crmSource'
  | 'stage'
  | 'temperature'
  | 'service'
  | 'krisah'
  | 'contact'
  | 'followUp'
  | 'created';

export type LeadFilterValues = {
  owner: string;
  crmSources: string[];
  stages: string[];
  temperatures: string[];
  services: string[];
  krisah: Exclude<KrisahStatus, 'none'> | '';
  hasEmail: '' | 'yes' | 'no';
  hasPhone: '' | 'yes' | 'no';
  followUp: '' | 'today' | 'overdue' | 'none';
  createdFrom: string;
  createdTo: string;
};

export const EMPTY_LEAD_FILTERS: LeadFilterValues = {
  owner: '',
  crmSources: [],
  stages: [],
  temperatures: [],
  services: [],
  krisah: '',
  hasEmail: '',
  hasPhone: '',
  followUp: '',
  createdFrom: '',
  createdTo: '',
};

export type OwnerOption = { value: string; label: string };

const ownerText = (owner: string, options: OwnerOption[]) =>
  owner === 'unassigned'
    ? 'Unassigned pool'
    : `Assigned to: ${options.find((o) => o.value === owner)?.label || 'Selected'}`;

// Leads.tsx imports this file and this file imports Leads.tsx labels, so read those labels
// only inside functions (at render), never at module load.

/** Fixed list, always shown (not built from the rows on screen). */
function crmSourceOptions() {
  return Object.entries(CRM_SOURCE_LABEL).map(([value, label]) => ({ value, label }));
}

const SERVICE_KEYS = ['coaching', 'consulting', 'realty', 'realty_portfolio', 'strategy_call'];
const MARKETING_SERVICE_KEYS = ['branding', 'social_media', 'happening_hyderabad'];
function serviceFilterOptions(withMarketing = false) {
  const keys = withMarketing ? [...SERVICE_KEYS, ...MARKETING_SERVICE_KEYS] : SERVICE_KEYS;
  return keys.map((value) => ({ value, label: SERVICE_LABEL[value] || value }));
}

const KRISAH_OPTIONS: { value: Exclude<KrisahStatus, 'none'>; label: string }[] = [
  { value: 'not_started', label: 'Not started' },
  { value: 'invite_sent', label: 'Invite sent' },
  { value: 'completed', label: 'Completed' },
];

const CONTACT_OPTIONS = [
  { field: 'hasEmail', value: 'yes', label: 'Has email' },
  { field: 'hasEmail', value: 'no', label: 'No email' },
  { field: 'hasPhone', value: 'yes', label: 'Has phone' },
  { field: 'hasPhone', value: 'no', label: 'No phone' },
] as const;

const pickedContact = (value: LeadFilterValues) => CONTACT_OPTIONS.filter((o) => value[o.field] === o.value);

const FOLLOW_UP_OPTIONS: { value: LeadFilterValues['followUp']; label: string }[] = [
  { value: 'today', label: 'Due today' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'none', label: 'No follow-up set' },
];

const neutralTone: ChipTone = { bg: tokens.overlayStrong, fg: tokens.text, dot: tokens.gold };

function stageShortLabel(stage: string): string {
  return STAGE_LABEL[stage] || stage;
}

function dayLabel(value: string): string {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Number of filter groups switched on (for the button badge). */
export function countActiveLeadFilters(value: LeadFilterValues): number {
  let n = 0;
  if (value.owner) n += 1;
  if (value.crmSources.length) n += 1;
  if (value.stages.length) n += 1;
  if (value.temperatures.length) n += 1;
  if (value.services.length) n += 1;
  if (value.krisah) n += 1;
  if (value.hasEmail || value.hasPhone) n += 1;
  if (value.followUp) n += 1;
  if (value.createdFrom || value.createdTo) n += 1;
  return n;
}

/** Plain text, e.g. for the "request export" message. */
export function describeLeadFilters(value: LeadFilterValues, ownerOptions: OwnerOption[] = []): string[] {
  const lines: string[] = [];
  if (value.owner) {
    lines.push(ownerText(value.owner, ownerOptions));
  }
  if (value.crmSources.length) {
    lines.push(`Lead source: ${value.crmSources.map((s) => CRM_SOURCE_LABEL[s] || s).join(', ')}`);
  }
  if (value.stages.length) lines.push(`Stage: ${value.stages.map(stageShortLabel).join(', ')}`);
  if (value.temperatures.length) {
    lines.push(`Status: ${value.temperatures.map((t) => TEMPERATURE_LABEL[t] || t).join(', ')}`);
  }
  if (value.services.length) lines.push(`Service: ${value.services.map((s) => SERVICE_LABEL[s] || s).join(', ')}`);
  if (value.krisah) lines.push(`KRISAH: ${KRISAH_OPTIONS.find((o) => o.value === value.krisah)?.label}`);
  if (pickedContact(value).length) lines.push(`Contact details: ${pickedContact(value).map((o) => o.label).join(', ')}`);
  if (value.followUp) lines.push(`Follow-up: ${FOLLOW_UP_OPTIONS.find((o) => o.value === value.followUp)?.label}`);
  if (value.createdFrom || value.createdTo) {
    lines.push(`Added: ${dayLabel(value.createdFrom) || 'any'} to ${dayLabel(value.createdTo) || 'today'}`);
  }
  return lines;
}

/** Turn the filter values into getLeads params. */
export function leadFiltersToParams(value: LeadFilterValues) {
  return {
    ...(value.owner ? { ownerId: value.owner } : {}),
    ...(value.crmSources.length ? { crmSource: value.crmSources.join(',') } : {}),
    ...(value.stages.length ? { stage: value.stages.join(',') } : {}),
    ...(value.temperatures.length ? { temperature: value.temperatures.join(',') } : {}),
    ...(value.services.length ? { service: value.services.join(',') } : {}),
    ...(value.krisah ? { krisah: value.krisah } : {}),
    ...(value.hasEmail ? { hasEmail: value.hasEmail } : {}),
    ...(value.hasPhone ? { hasPhone: value.hasPhone } : {}),
    ...(value.followUp ? { followUp: value.followUp } : {}),
    ...(value.createdFrom ? { createdFrom: value.createdFrom } : {}),
    ...(value.createdTo ? { createdTo: value.createdTo } : {}),
  };
}

// ---------------------------------------------------------------------------
// Button
// ---------------------------------------------------------------------------

export function LeadFiltersButton({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <Badge
      badgeContent={count}
      invisible={!count}
      sx={{ '& .MuiBadge-badge': { bgcolor: tokens.gold, color: tokens.black, fontWeight: 700 } }}
    >
      <Button
        variant="outlined"
        size="small"
        startIcon={<FilterListIcon sx={{ fontSize: 18 }} />}
        onClick={onClick}
        sx={{
          height: 40,
          borderRadius: '8px',
          textTransform: 'none',
          fontWeight: 600,
          fontSize: 13,
          px: 1.75,
          color: count ? tokens.goldText : tokens.text,
          borderColor: count ? tokens.gold : tokens.border,
          bgcolor: count ? tokens.goldSoft : tokens.input,
          '&:hover': { borderColor: tokens.gold, bgcolor: tokens.hover },
        }}
      >
        Filters
      </Button>
    </Badge>
  );
}

// ---------------------------------------------------------------------------
// Active chips row
// ---------------------------------------------------------------------------

export function ActiveLeadFilterChips({
  value,
  ownerOptions = [],
  onChange,
}: {
  value: LeadFilterValues;
  ownerOptions?: OwnerOption[];
  onChange: (next: LeadFilterValues) => void;
}) {
  const chips: { key: string; label: string; tone: ChipTone; remove: () => void }[] = [];
  const set = (patch: Partial<LeadFilterValues>) => onChange({ ...value, ...patch });

  if (value.owner) {
    chips.push({
      key: 'owner',
      label: ownerText(value.owner, ownerOptions),
      tone: neutralTone,
      remove: () => set({ owner: '' }),
    });
  }
  value.crmSources.forEach((s) =>
    chips.push({
      key: `src-${s}`,
      label: CRM_SOURCE_LABEL[s] || s,
      tone: CRM_SOURCE_TONE[s] || neutralTone,
      remove: () => set({ crmSources: value.crmSources.filter((x) => x !== s) }),
    }),
  );
  value.stages.forEach((s) =>
    chips.push({
      key: `stage-${s}`,
      label: stageShortLabel(s),
      tone: STAGE_TONE[s] || neutralTone,
      remove: () => set({ stages: value.stages.filter((x) => x !== s) }),
    }),
  );
  value.temperatures.forEach((t) =>
    chips.push({
      key: `heat-${t}`,
      label: TEMPERATURE_LABEL[t] || t,
      tone: TEMPERATURE_TONE[t] || neutralTone,
      remove: () => set({ temperatures: value.temperatures.filter((x) => x !== t) }),
    }),
  );
  value.services.forEach((s) =>
    chips.push({
      key: `svc-${s}`,
      label: SERVICE_LABEL[s] || s,
      tone: neutralTone,
      remove: () => set({ services: value.services.filter((x) => x !== s) }),
    }),
  );
  if (value.krisah) {
    chips.push({
      key: 'krisah',
      label: `KRISAH: ${KRISAH_OPTIONS.find((o) => o.value === value.krisah)?.label}`,
      tone: neutralTone,
      remove: () => set({ krisah: '' }),
    });
  }
  pickedContact(value).forEach((o) =>
    chips.push({
      key: o.field,
      label: o.label,
      tone: neutralTone,
      remove: () => set({ [o.field]: '' }),
    }),
  );
  if (value.followUp) {
    chips.push({
      key: 'followUp',
      label: FOLLOW_UP_OPTIONS.find((o) => o.value === value.followUp)?.label || 'Follow-up',
      tone: neutralTone,
      remove: () => set({ followUp: '' }),
    });
  }
  if (value.createdFrom || value.createdTo) {
    chips.push({
      key: 'created',
      label: `Added ${dayLabel(value.createdFrom) || 'any'} to ${dayLabel(value.createdTo) || 'today'}`,
      tone: neutralTone,
      remove: () => set({ createdFrom: '', createdTo: '' }),
    });
  }

  if (!chips.length) return null;

  return (
    <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', alignItems: 'center', mt: 1.25 }}>
      <Typography variant="caption" sx={{ color: tokens.textMuted, mr: 0.25 }}>
        Showing:
      </Typography>
      {chips.map((chip) => (
        <Chip
          key={chip.key}
          size="small"
          label={chip.label}
          onDelete={chip.remove}
          sx={{
            height: 24,
            fontSize: 11.5,
            fontWeight: 600,
            borderRadius: '6px',
            bgcolor: chip.tone.bg,
            color: chip.tone.fg,
            border: `1px solid ${chip.tone.dot}55`,
            '& .MuiChip-deleteIcon': { color: chip.tone.fg, opacity: 0.7, fontSize: 15 },
            '& .MuiChip-deleteIcon:hover': { color: chip.tone.fg, opacity: 1 },
          }}
        />
      ))}
      <Button
        size="small"
        onClick={() => onChange(EMPTY_LEAD_FILTERS)}
        sx={{ textTransform: 'none', fontSize: 12, fontWeight: 600, color: tokens.goldText, minWidth: 0 }}
      >
        Clear all
      </Button>
    </Box>
  );
}

// ---------------------------------------------------------------------------
// Side panel
// ---------------------------------------------------------------------------

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <Box>
      <Typography sx={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.4, textTransform: 'uppercase', color: tokens.textMuted }}>
        {title}
      </Typography>
      {hint ? (
        <Typography variant="caption" sx={{ color: tokens.textMuted, display: 'block', mt: 0.25 }}>
          {hint}
        </Typography>
      ) : null}
      <Box sx={{ mt: 1 }}>{children}</Box>
    </Box>
  );
}

/** Clickable option: outlined when off, filled with its own colour when on. */
function OptionChip({
  label,
  selected,
  tone,
  title,
  onClick,
}: {
  label: string;
  selected: boolean;
  tone?: ChipTone;
  title?: string;
  onClick: () => void;
}) {
  const t = tone || neutralTone;
  return (
    <Chip
      label={label}
      title={title}
      clickable
      onClick={onClick}
      icon={
        <Box
          component="span"
          sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: t.dot, ml: '10px !important', flexShrink: 0 }}
        />
      }
      sx={{
        height: 30,
        fontSize: 12.5,
        fontWeight: 600,
        borderRadius: '8px',
        border: `1px solid ${selected ? t.dot : tokens.border}`,
        bgcolor: selected ? t.bg : 'transparent',
        color: selected ? t.fg : tokens.text,
        '&:hover': { bgcolor: selected ? t.bg : tokens.hover },
      }}
    />
  );
}

function toggle(list: string[], item: string): string[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

const dateFieldSx = {
  flex: 1,
  '& .MuiOutlinedInput-root': {
    bgcolor: tokens.input,
    borderRadius: '8px',
    fontSize: 13,
    '& fieldset': { borderColor: tokens.fieldBorder },
    '&.Mui-focused fieldset': { borderColor: tokens.gold },
  },
  '& input::-webkit-calendar-picker-indicator': { filter: 'invert(0.8)' },
} as const;

export function LeadFiltersDrawer({
  open,
  title,
  subtitle,
  fields,
  value,
  ownerOptions = [],
  stageOptions,
  marketingServices = false,
  onClose,
  onApply,
}: {
  open: boolean;
  /** Changes per page, e.g. "Filter leads" or "Filter Sales Mandate leads". */
  title: string;
  subtitle?: string;
  fields: LeadFilterField[];
  value: LeadFilterValues;
  ownerOptions?: OwnerOption[];
  /** Branding and Marketing tabs pass their short stage list (no sales groups). */
  stageOptions?: readonly { value: string; label: string }[];
  /** Office Leads: Service filter also offers Brand Consulting, Social Media, HH. */
  marketingServices?: boolean;
  onClose: () => void;
  onApply: (next: LeadFilterValues) => void;
}) {
  const [draft, setDraft] = useState<LeadFilterValues>(value);

  // Each open starts from what is applied now.
  useEffect(() => {
    if (open) setDraft(value);
  }, [open, value]);

  const has = (field: LeadFilterField) => fields.includes(field);
  const set = (patch: Partial<LeadFilterValues>) => setDraft((prev) => ({ ...prev, ...patch }));
  const draftCount = countActiveLeadFilters(draft);

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      // The admin header sits at drawer + 1; keep this panel above it so its top is not hidden.
      sx={{ zIndex: (theme) => theme.zIndex.modal }}
      PaperProps={{
        sx: {
          width: { xs: '100%', sm: 420 },
          bgcolor: tokens.panel,
          borderLeft: `1px solid ${tokens.border}`,
          display: 'flex',
          flexDirection: 'column',
        },
      }}
    >
      <Box sx={{ px: 2.5, py: 2, display: 'flex', alignItems: 'flex-start', gap: 1 }}>
        <FilterListIcon sx={{ color: tokens.gold, mt: 0.25 }} />
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 17 }}>{title}</Typography>
          {subtitle ? (
            <Typography variant="caption" sx={{ color: tokens.textMuted }}>
              {subtitle}
            </Typography>
          ) : null}
        </Box>
        <IconButton size="small" onClick={onClose} aria-label="Close filters">
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>
      <Divider />

      <Stack spacing={3} sx={{ px: 2.5, py: 2.5, overflowY: 'auto', flex: 1 }}>
        {has('owner') && ownerOptions.length > 0 ? (
          <Section title="Assigned to" hint="Unassigned pool is open work. Sales never see peers' leads.">
            <Autocomplete
              size="small"
              options={ownerOptions}
              value={ownerOptions.find((o) => o.value === draft.owner) || ownerOptions[0]}
              onChange={(_e, next) => set({ owner: next?.value || '' })}
              getOptionLabel={(o) => o.label}
              isOptionEqualToValue={(a, b) => a.value === b.value}
              disableClearable
              renderInput={(params) => <TextField {...params} placeholder="Search by name" />}
              sx={{
                '& .MuiOutlinedInput-root': {
                  bgcolor: tokens.input,
                  borderRadius: '8px',
                  fontSize: 13,
                  '& fieldset': { borderColor: tokens.fieldBorder },
                  '&.Mui-focused fieldset': { borderColor: tokens.gold },
                },
              }}
            />
          </Section>
        ) : null}

        {has('crmSource') ? (
          <Section title="Lead source" hint="Where the lead came from. Pick one or more.">
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
              {crmSourceOptions().map((o) => (
                <OptionChip
                  key={o.value}
                  label={o.label}
                  tone={CRM_SOURCE_TONE[o.value]}
                  selected={draft.crmSources.includes(o.value)}
                  onClick={() => set({ crmSources: toggle(draft.crmSources, o.value) })}
                />
              ))}
            </Box>
          </Section>
        ) : null}

        {has('stage') ? (
          <Section
            title="Stage"
            hint={stageOptions ? undefined : 'Tap a group to pick all its stages, or pick single stages below.'}
          >
            {stageOptions ? null : (
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mb: 1.25 }}>
              {STAGE_GROUPS.map((group) => {
                const allOn = group.stages.every((s) => draft.stages.includes(s));
                return (
                  <OptionChip
                    key={group.key}
                    label={group.label}
                    title={group.stages.map(stageShortLabel).join(', ')}
                    tone={STAGE_TONE[group.stages[0]]}
                    selected={allOn}
                    onClick={() =>
                      set({
                        stages: allOn
                          ? draft.stages.filter((s) => !group.stages.includes(s))
                          : [...new Set([...draft.stages, ...group.stages])],
                      })
                    }
                  />
                );
              })}
            </Box>
            )}
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
              {(stageOptions || STAGE_OPTIONS).map((o) => (
                <OptionChip
                  key={o.value}
                  label={o.label}
                  title={STAGE_HINT[o.value]}
                  tone={STAGE_TONE[o.value]}
                  selected={draft.stages.includes(o.value)}
                  onClick={() => set({ stages: toggle(draft.stages, o.value) })}
                />
              ))}
            </Box>
          </Section>
        ) : null}

        {has('temperature') ? (
          <Section title="Status">
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
              {TEMPERATURE_OPTIONS.map((o) => (
                <OptionChip
                  key={o.value}
                  label={o.label}
                  tone={TEMPERATURE_TONE[o.value]}
                  selected={draft.temperatures.includes(o.value)}
                  onClick={() => set({ temperatures: toggle(draft.temperatures, o.value) })}
                />
              ))}
            </Box>
          </Section>
        ) : null}

        {has('followUp') ? (
          <Section title="Follow-up">
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
              {FOLLOW_UP_OPTIONS.map((o) => (
                <OptionChip
                  key={o.value}
                  label={o.label}
                  selected={draft.followUp === o.value}
                  onClick={() => set({ followUp: draft.followUp === o.value ? '' : o.value })}
                />
              ))}
            </Box>
          </Section>
        ) : null}

        {has('service') ? (
          <Section title="Service">
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
              {serviceFilterOptions(marketingServices).map((o) => (
                <OptionChip
                  key={o.value}
                  label={o.label}
                  selected={draft.services.includes(o.value)}
                  onClick={() => set({ services: toggle(draft.services, o.value) })}
                />
              ))}
            </Box>
          </Section>
        ) : null}

        {has('contact') ? (
          <Section title="Contact details" hint="Pick one for email, one for phone, or both.">
            <Box sx={{ display: 'grid', gap: 0.75, gridTemplateColumns: 'repeat(2, max-content)' }}>
              {CONTACT_OPTIONS.map((o) => (
                <OptionChip
                  key={`${o.field}-${o.value}`}
                  label={o.label}
                  selected={draft[o.field] === o.value}
                  onClick={() => set({ [o.field]: draft[o.field] === o.value ? '' : o.value })}
                />
              ))}
            </Box>
          </Section>
        ) : null}

        {has('krisah') ? (
          <Section title="KRISAH assessment">
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
              {KRISAH_OPTIONS.map((o) => (
                <OptionChip
                  key={o.value}
                  label={o.label}
                  selected={draft.krisah === o.value}
                  onClick={() => set({ krisah: draft.krisah === o.value ? '' : o.value })}
                />
              ))}
            </Box>
          </Section>
        ) : null}

        {has('created') ? (
          <Section title="Date added">
            <Box sx={{ display: 'flex', gap: 1 }}>
              <DateField
                label="From"
                value={draft.createdFrom}
                onChange={(next) => set({ createdFrom: next })}
                max={draft.createdTo || undefined}
                disableFuture
                sx={dateFieldSx}
              />
              <DateField
                label="To"
                value={draft.createdTo}
                onChange={(next) => set({ createdTo: next })}
                min={draft.createdFrom || undefined}
                disableFuture
                sx={dateFieldSx}
              />
            </Box>
          </Section>
        ) : null}
      </Stack>

      <Divider />
      <Box sx={{ px: 2.5, py: 1.75, display: 'flex', gap: 1, alignItems: 'center' }}>
        <Button
          onClick={() => setDraft(EMPTY_LEAD_FILTERS)}
          sx={{ textTransform: 'none', fontWeight: 600, color: tokens.textMuted }}
        >
          Clear all
        </Button>
        <Box sx={{ flex: 1 }} />
        <Button onClick={onClose} sx={{ textTransform: 'none', fontWeight: 600, color: tokens.text }}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => {
            onApply(draft);
            onClose();
          }}
          sx={{
            textTransform: 'none',
            fontWeight: 700,
            bgcolor: tokens.gold,
            color: tokens.black,
            '&:hover': { bgcolor: tokens.goldHover },
          }}
        >
          Apply{draftCount ? ` (${draftCount})` : ''}
        </Button>
      </Box>
    </Drawer>
  );
}
