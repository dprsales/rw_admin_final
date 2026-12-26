import React, { useEffect, useMemo, useState } from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import { ThemeProvider } from '@mui/material/styles';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createSalesProject,
  getMyProjects,
  searchSalesProjects,
  type SalesProject,
} from '../../api/services';
import { deskMui } from '../../crm/crmMuiTheme';

/** What a form keeps for the chosen project. */
export type PickedProject = { _id: string; title: string; location?: string };

type Props = {
  value: PickedProject | null;
  onChange: (next: PickedProject | null) => void;
  label?: string;
  helperText?: string;
  disabled?: boolean;
  /** Show "Add sales project" when the name is not in the list. */
  canAdd?: boolean;
  /** `crm` = dark desk look; `admin` = office app look. */
  tone?: 'admin' | 'crm';
  size?: 'small' | 'medium';
  /** Offer only these (a person kept to some projects). Empty or missing = search every project. */
  only?: PickedProject[];
};

const asOption = (p: PickedProject): SalesProject => ({
  _id: p._id,
  title: p.title,
  location: p.location || '',
  slug: '',
  developer: '',
  propertyType: '',
  showOnSite: true,
  salesActive: true,
  salesOnly: false,
});

/** The signed-in person's own projects, for `only`. */
export function useMyProjects(enabled = true) {
  return useQuery({ queryKey: ['my-projects'], queryFn: getMyProjects, enabled, staleTime: 60 * 1000 });
}

function useDebounced<T>(value: T, ms: number): T {
  const [out, setOut] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setOut(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return out;
}

function apiMessage(error: unknown, fallback: string): string {
  const message = (error as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  if (Array.isArray(message)) return message.join(' ');
  return typeof message === 'string' && message.trim() ? message : fallback;
}

/**
 * Searchable project select for leads. Searches the server as you type (name, area or
 * developer) and shows up to 20 matches in a short list with its own scroll, so the page
 * never grows. Only projects marked Active for sales appear.
 */
const ProjectPicker: React.FC<Props> = ({
  value,
  onChange,
  label = 'Project',
  helperText,
  disabled,
  canAdd = false,
  tone = 'admin',
  size = 'small',
  only,
}) => {
  const limited = Boolean(only?.length);
  const [input, setInput] = useState('');
  const [open, setOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  // The box shows the chosen project's name; that is not a search, so opening it lists everything.
  const typed = input.trim() === (value?.title || '').trim() ? '' : input.trim();
  const term = useDebounced(typed, 250);

  const search = useQuery({
    queryKey: ['sales-projects', 'options', term],
    queryFn: () => searchSalesProjects(term, 20),
    enabled: open && !disabled && !limited,
    staleTime: 60 * 1000,
  });

  const options = useMemo<SalesProject[]>(() => {
    if (!only?.length) return search.data || [];
    return only.filter((p) => p.title.toLowerCase().includes(typed.toLowerCase())).map(asOption);
  }, [only, typed, search.data]);
  const selected = useMemo<SalesProject | null>(() => {
    if (!value) return null;
    return options.find((p) => p._id === value._id) || asOption(value);
  }, [options, value]);

  const startAdd = () => {
    setAddOpen(true);
    setOpen(false);
  };

  const noOptions = search.isError ? (
    'Could not load projects'
  ) : (
    <Stack spacing={1} alignItems="flex-start">
      <span>{term ? `No project matches "${term}"` : 'Type to search projects'}</span>
      {canAdd && term && !limited ? (
        <Button size="small" variant="outlined" onMouseDown={(e) => e.preventDefault()} onClick={startAdd}>
          Add "{term}" as a sales project
        </Button>
      ) : null}
    </Stack>
  );

  const field = (
    <Autocomplete<SalesProject, false, false, false>
      fullWidth
      size={size}
      open={open}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      options={options}
      value={selected}
      onChange={(_e, next) =>
        onChange(next ? { _id: next._id, title: next.title, location: next.location } : null)
      }
      inputValue={input}
      onInputChange={(_e, next) => setInput(next)}
      // The server already filtered by the typed text.
      filterOptions={(x) => x}
      getOptionLabel={(p) => p.title}
      isOptionEqualToValue={(a, b) => a._id === b._id}
      loading={search.isFetching}
      disabled={disabled}
      noOptionsText={noOptions}
      clearOnBlur
      blurOnSelect
      ListboxProps={{ style: { maxHeight: 264 } }}
      slotProps={{ popper: { placement: 'bottom-start', style: { minWidth: 260 } } }}
      renderOption={(props, p) => {
        const { key, ...rest } = props as React.HTMLAttributes<HTMLLIElement> & { key: string };
        const sub = limited ? 'Your project' : [p.location, p.developer].filter(Boolean).join(' · ');
        return (
          <li key={key} {...rest}>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                {p.title}
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap component="div">
                {sub || 'No area added'}
                {!p.showOnSite ? ' · sales only' : ''}
              </Typography>
            </Box>
          </li>
        );
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          label={tone === 'admin' ? label : undefined}
          placeholder={limited ? 'Choose your project' : 'Search project, area or developer'}
          helperText={helperText}
        />
      )}
    />
  );

  const addDialog = (
    <AddSalesProjectDialog
      open={addOpen}
      initialTitle={input.trim()}
      onClose={() => setAddOpen(false)}
      onAdded={(row) => onChange({ _id: row._id, title: row.title, location: row.location })}
    />
  );

  if (tone === 'crm') {
    return (
      <ThemeProvider theme={deskMui}>
        {field}
        {addDialog}
      </ThemeProvider>
    );
  }
  return (
    <>
      {field}
      {addDialog}
    </>
  );
};

export default ProjectPicker;

/** Add a sales-only project: name, area, developer, type. Hidden from the website. */
export const AddSalesProjectDialog: React.FC<{
  open: boolean;
  initialTitle?: string;
  onClose: () => void;
  onAdded?: (row: SalesProject) => void;
}> = ({ open, initialTitle = '', onClose, onAdded }) => {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState({ title: '', location: '', developer: '', propertyType: 'Apartments' });

  const add = useMutation({
    mutationFn: () =>
      createSalesProject({
        title: draft.title.trim(),
        location: draft.location.trim(),
        ...(draft.developer.trim() ? { developer: draft.developer.trim() } : {}),
        propertyType: draft.propertyType as 'Apartments' | 'Villas',
      }),
    onSuccess: (row) => {
      void queryClient.invalidateQueries({ queryKey: ['sales-projects'] });
      onAdded?.(row);
      onClose();
    },
  });

  useEffect(() => {
    if (!open) return;
    setDraft({ title: initialTitle, location: '', developer: '', propertyType: 'Apartments' });
    add.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Add sales project</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            For a mandate with no landing page. It stays off the website and shows in lead project
            search right away.
          </Typography>
          {add.isError ? <Alert severity="error">{apiMessage(add.error, 'Could not add the project.')}</Alert> : null}
          <TextField
            size="small"
            label="Project name"
            value={draft.title}
            onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
            inputProps={{ maxLength: 120 }}
            required
            autoFocus
          />
          <TextField
            size="small"
            label="Area / location"
            value={draft.location}
            onChange={(e) => setDraft((d) => ({ ...d, location: e.target.value }))}
            inputProps={{ maxLength: 120 }}
            required
          />
          <TextField
            size="small"
            label="Developer (optional)"
            value={draft.developer}
            onChange={(e) => setDraft((d) => ({ ...d, developer: e.target.value }))}
            inputProps={{ maxLength: 120 }}
          />
          <TextField
            size="small"
            select
            label="Type"
            value={draft.propertyType}
            onChange={(e) => setDraft((d) => ({ ...d, propertyType: e.target.value }))}
          >
            <MenuItem value="Apartments">Apartments</MenuItem>
            <MenuItem value="Villas">Villas</MenuItem>
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={add.isPending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={draft.title.trim().length < 2 || draft.location.trim().length < 2 || add.isPending}
          onClick={() => add.mutate()}
        >
          {add.isPending ? 'Adding…' : 'Add project'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
