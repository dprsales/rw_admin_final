import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { getCareerRoleOptions, updateApplication, type CareerRoleOption } from '../../api/services';
import { tokens } from '../../Theme/tokens';
import {
  Application,
  ApplicationEditField,
  EDIT_FIELD_LABELS,
  applicationErrorMessage,
} from './applicationShared';

type Form = Record<ApplicationEditField, string>;
type FieldSpec = {
  name: ApplicationEditField;
  max: number;
  options?: string[];
  type?: 'email' | 'tel' | 'url';
  help?: string;
  wide?: boolean;
};

/** Same choices as the public apply form. Older answers in other words stay as they are. */
const SECTIONS: { title: string; fields: FieldSpec[] }[] = [
  {
    title: 'Contact',
    fields: [
      { name: 'name', max: 120 },
      { name: 'number', max: 30, type: 'tel' },
      { name: 'email', max: 200, type: 'email', help: 'Emails to the candidate go here.' },
      { name: 'currentLocation', max: 120 },
      { name: 'linkedinUrl', max: 300, type: 'url' },
      { name: 'portfolioUrl', max: 300, type: 'url' },
    ],
  },
  {
    title: 'Experience and expectations',
    fields: [
      { name: 'experience', max: 60 },
      { name: 'experienceLevel', max: 60, options: ['Fresher', 'Junior', 'Mid-level', 'Senior'] },
      { name: 'relevantExperience', max: 500, wide: true },
      { name: 'currentCtc', max: 60 },
      { name: 'expectedCtc', max: 60 },
      { name: 'noticePeriod', max: 60, options: ['Immediate', '15 days', '30 days', '60 days', '90 days'] },
      { name: 'relocation', max: 60, options: ['Yes', 'No', 'Maybe, depending on the role'] },
      { name: 'workMode', max: 60, options: ['Onsite (in office)', 'Remote'] },
    ],
  },
  {
    title: 'How they heard about us',
    fields: [
      {
        name: 'applicationSource',
        max: 120,
        options: ['LinkedIn', 'Company website', 'Employee referral', 'Job portal', 'Social media', 'Other'],
      },
      { name: 'referredBy', max: 120 },
      { name: 'applicationSourceOther', max: 200 },
    ],
  },
  {
    title: 'References',
    fields: [
      { name: 'ref1Name', max: 120 },
      { name: 'ref2Name', max: 120 },
      { name: 'ref1Number', max: 30, type: 'tel' },
      { name: 'ref2Number', max: 30, type: 'tel' },
      { name: 'ref1Relationship', max: 120 },
      { name: 'ref2Relationship', max: 120 },
    ],
  },
];
const ROLE_MAX = 120;
const FIELDS = Object.keys(EDIT_FIELD_LABELS) as ApplicationEditField[];
const REQUIRED: ApplicationEditField[] = ['jobTitle', 'name', 'number', 'email'];

const toForm = (application: Application) =>
  Object.fromEntries(FIELDS.map((name) => [name, String(application[name] ?? '')])) as Form;

/** HR corrects an application. Only the fields that changed are sent. */
const ApplicationEditDialog: React.FC<{
  open: boolean;
  application: Application;
  onClose: () => void;
}> = ({ open, application, onClose }) => {
  const queryClient = useQueryClient();
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down('sm'));
  const titleId = React.useId();
  const [form, setForm] = useState<Form>(() => toForm(application));

  const { data: roles = [], isPending: rolesLoading } = useQuery<CareerRoleOption[], Error>({
    queryKey: ['career-role-options'],
    queryFn: getCareerRoleOptions,
    staleTime: 5 * 60 * 1000,
    enabled: open,
  });
  // Grouped lists need their rows together.
  const roleOptions = useMemo(() => {
    const order = [...new Set(roles.map((role) => role.category))];
    return [...roles].sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category));
  }, [roles]);

  const saved = useMemo(() => toForm(application), [application]);
  const changed = FIELDS.filter((name) => form[name].trim() !== saved[name].trim());

  const errors: Partial<Form> = {};
  for (const name of REQUIRED) {
    if (!form[name].trim()) errors[name] = `${EDIT_FIELD_LABELS[name]} cannot be empty`;
  }
  if (!errors.email && changed.includes('email') && !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(form.email.trim())) {
    errors.email = 'Enter one valid email address';
  }

  const save = useMutation({
    mutationFn: () =>
      updateApplication(application._id, Object.fromEntries(changed.map((name) => [name, form[name].trim()]))),
    onSuccess: (updated: Application) => {
      queryClient.setQueryData(['application', application._id], updated);
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: ['resume-bank'] });
      toast.success('Application updated');
      onClose();
    },
  });

  const { reset } = save;
  useEffect(() => {
    if (!open) return;
    setForm(toForm(application));
    reset();
    // Start from the saved values each time it opens, not on background refreshes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (name: ApplicationEditField) => (value: string) =>
    setForm((current) => ({ ...current, [name]: value }));

  const visible = (name: ApplicationEditField) => {
    if (name === 'referredBy') return form.applicationSource === 'Employee referral' || Boolean(saved.referredBy);
    if (name === 'applicationSourceOther') return form.applicationSource === 'Other' || Boolean(saved.applicationSourceOther);
    return true;
  };

  const inputFor = ({ name, max, options, type, help }: FieldSpec) => {
    const common = {
      label: EDIT_FIELD_LABELS[name],
      required: REQUIRED.includes(name),
      error: Boolean(errors[name]),
      helperText: errors[name] || help,
      fullWidth: true,
    };
    if (!options) {
      return (
        <TextField
          {...common}
          type={type || 'text'}
          value={form[name]}
          onChange={(e) => set(name)(e.target.value)}
          disabled={save.isPending}
          inputProps={{ maxLength: max }}
        />
      );
    }
    return (
      <Autocomplete
        freeSolo
        forcePopupIcon
        options={options}
        // Show every choice on opening, not only the ones matching the saved text.
        filterOptions={(all) => all}
        inputValue={form[name]}
        value={form[name]}
        onInputChange={(_, value, reason) => {
          if (reason !== 'reset') set(name)(value);
        }}
        onChange={(_, value) => set(name)(value || '')}
        disabled={save.isPending}
        renderInput={(params) => (
          <TextField {...params} {...common} inputProps={{ ...params.inputProps, maxLength: max }} />
        )}
      />
    );
  };

  const message = save.error ? applicationErrorMessage(save.error) : '';
  const dirty = changed.length > 0;

  return (
    <Dialog
      open={open}
      // A stray click outside must not throw away typed changes.
      onClose={save.isPending || dirty ? undefined : onClose}
      maxWidth="md"
      fullWidth
      fullScreen={phone}
      aria-labelledby={titleId}
      PaperProps={{
        sx: { backgroundColor: tokens.panel, border: `1px solid ${tokens.border}`, boxShadow: tokens.shadowStrong },
      }}
    >
      <DialogTitle id={titleId}>Edit application</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={3.5} sx={{ py: 0.5 }}>
          <Autocomplete<CareerRoleOption, false, false, true>
            freeSolo
            forcePopupIcon
            options={roleOptions}
            loading={rolesLoading}
            groupBy={(role) => role.category}
            getOptionLabel={(role) => (typeof role === 'string' ? role : role.title)}
            isOptionEqualToValue={(a, b) => a.title === b.title}
            // Until HR types something new, show the full list of roles.
            filterOptions={(all, state) => {
              const q = state.inputValue.trim().toLowerCase();
              return !q || q === saved.jobTitle.trim().toLowerCase()
                ? all
                : all.filter((role) => role.title.toLowerCase().includes(q));
            }}
            inputValue={form.jobTitle}
            onInputChange={(_, value, reason) => {
              if (reason !== 'reset') set('jobTitle')(value);
            }}
            onChange={(_, value) => set('jobTitle')(typeof value === 'string' ? value : value?.title || '')}
            disabled={save.isPending}
            renderInput={(params) => (
              <TextField
                {...params}
                label={EDIT_FIELD_LABELS.jobTitle}
                required
                error={Boolean(errors.jobTitle)}
                helperText={errors.jobTitle || 'Pick an open role. The Resume bank role follows if it was the same.'}
                inputProps={{ ...params.inputProps, maxLength: ROLE_MAX }}
              />
            )}
          />
          {SECTIONS.map((section) => (
            <Box key={section.title} component="section" aria-label={section.title}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2 }}>
                {section.title}
              </Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                {section.fields.filter((spec) => visible(spec.name)).map((spec) => (
                  <Box key={spec.name} sx={spec.wide ? { gridColumn: '1 / -1' } : undefined}>
                    {inputFor(spec)}
                  </Box>
                ))}
              </Box>
            </Box>
          ))}
          <Typography variant="body2" color="text.secondary">
            The candidate's written answers, scores, resume and reference number cannot be changed.
          </Typography>
        </Stack>
      </DialogContent>
      {message ? (
        <Alert severity="error" sx={{ mx: 3, mt: 2 }}>
          {Array.isArray(message) ? message.join('. ') : message}
        </Alert>
      ) : null}
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }} aria-live="polite">
          {dirty ? `${changed.length} ${changed.length === 1 ? 'change' : 'changes'}` : 'No changes yet'}
        </Typography>
        <Button onClick={onClose} disabled={save.isPending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => save.mutate()}
          disabled={!dirty || Object.keys(errors).length > 0 || save.isPending}
          startIcon={save.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          {save.isPending ? 'Saving...' : 'Save changes'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ApplicationEditDialog;
