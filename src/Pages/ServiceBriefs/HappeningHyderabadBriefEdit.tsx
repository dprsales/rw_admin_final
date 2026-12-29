import React, { useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Switch,
  TextField,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { updateLeadBrief } from '../../api/services';
import { asRecord, briefText, briefView, type HappeningHyderabadEnquiryRow } from './HappeningHyderabadEnquiriesPanel';
import { errorMessage } from './shared';

/** Older briefs kept these beside the sections; once edited they live only inside the sections. */
const FLAT_KEYS = [
  'linkedIn', 'websiteUrl', 'aboutBrand', 'whyFeature', 'featureTypes', 'featureTypesOther', 'tagOnPost',
  'includeDirector', 'directorName', 'directorDesignation', 'preferredTimeline', 'preferredMonth', 'additionalNotes',
];

const SHORT_FIELDS = [
  ['name', 'Name'],
  ['businessName', 'Business'],
  ['email', 'Email'],
  ['phoneNumber', 'Phone'],
  ['websiteUrl', 'Website'],
  ['linkedIn', 'LinkedIn'],
  ['preferredMonth', 'Preferred month'],
  ['tagOnPost', 'Whom to tag on the post'],
] as const;

const LONG_FIELDS = [
  ['featureTypes', 'Feature type (one per line)'],
  ['aboutBrand', 'About the brand'],
  ['whyFeature', 'Why feature'],
  ['additionalNotes', 'Notes'],
] as const;

/** Edit the Happening Hyderabad form kept on a lead. */
const HappeningHyderabadBriefEdit: React.FC<{
  leadId: string;
  row: HappeningHyderabadEnquiryRow;
  onClose: () => void;
}> = ({ leadId, row, onClose }) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(() => {
    const view = briefView(row);
    return {
      ...view,
      name: row.name || '',
      businessName: row.businessName || '',
      email: row.email || '',
      phoneNumber: row.phoneNumber || '',
      featureTypes: view.featureTypes.join('\n'),
      includeDirector: view.includeDirector === 'Yes',
    };
  });

  const save = useMutation({
    mutationFn: () => {
      const old = asRecord(row.brief);
      const kept = Object.fromEntries(Object.entries(old).filter(([key]) => !FLAT_KEYS.includes(key)));
      const text = (value: string) => value.trim();
      // Notes on some briefs come from the plain message; keep the two in step only then.
      const notesFromMessage = !briefText(asRecord(old.additional).additionalNotes) && !briefText(old.additionalNotes);
      return updateLeadBrief(leadId, {
        name: text(form.name),
        businessName: text(form.businessName),
        email: text(form.email),
        phoneNumber: text(form.phoneNumber),
        preferredMonth: text(form.preferredMonth),
        ...(notesFromMessage ? { message: text(form.additionalNotes) } : {}),
        brief: {
          ...kept,
          brandDetails: { ...asRecord(old.brandDetails), websiteUrl: text(form.websiteUrl), linkedIn: text(form.linkedIn) },
          about: { ...asRecord(old.about), aboutBrand: text(form.aboutBrand) },
          feature: {
            ...asRecord(old.feature),
            featureTypes: form.featureTypes.split('\n').map(text).filter(Boolean),
            featureTypesOther: '',
            whyFeature: text(form.whyFeature),
            tagOnPost: text(form.tagOnPost),
          },
          director: {
            ...asRecord(old.director),
            tagOnPost: '',
            includeDirector: form.includeDirector,
            directorName: text(form.directorName),
            directorDesignation: text(form.directorDesignation),
          },
          timeline: { ...asRecord(old.timeline), preferredTimeline: text(form.preferredMonth) },
          additional: { ...asRecord(old.additional), additionalNotes: text(form.additionalNotes) },
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['lead-activities', leadId] });
      toast.success('Form details updated');
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const field = (key: Exclude<keyof typeof form, 'includeDirector'>, label: string, long = false) => (
    <TextField
      key={key}
      label={label}
      size="small"
      fullWidth
      value={form[key]}
      onChange={(event) => setForm({ ...form, [key]: event.target.value })}
      {...(long ? { multiline: true, minRows: 2, sx: { gridColumn: '1 / -1' } } : {})}
    />
  );

  return (
    <Dialog open onClose={() => !save.isPending && onClose()} fullWidth maxWidth="md">
      <DialogTitle sx={{ fontWeight: 700 }}>Edit form details</DialogTitle>
      <DialogContent dividers>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
          {SHORT_FIELDS.map(([key, label]) => field(key, label))}
          <FormControlLabel
            sx={{ gridColumn: '1 / -1' }}
            control={
              <Switch
                checked={form.includeDirector}
                onChange={(event) => setForm({ ...form, includeDirector: event.target.checked })}
              />
            }
            label="Feature the director or founder"
          />
          {form.includeDirector ? field('directorName', 'Person to feature') : null}
          {form.includeDirector ? field('directorDesignation', 'Designation') : null}
          {LONG_FIELDS.map(([key, label]) => field(key, label, true))}
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button variant="outlined" onClick={onClose} disabled={save.isPending}>Cancel</Button>
        <Button variant="contained" onClick={() => save.mutate()} disabled={save.isPending}>
          {save.isPending ? 'Saving...' : 'Save changes'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default HappeningHyderabadBriefEdit;
