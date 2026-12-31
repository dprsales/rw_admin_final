import React, { useEffect, useMemo, useState } from 'react';
import { Autocomplete, Button, TextField } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { addLeadSource, getLeadSources, searchSalesProjects } from '../../api/services';
import { CRM_SOURCE_LABEL } from '../Leads/Leads';

type Props = { value: string; onChange: (next: string) => void };

/** The company source list, same as Add Lead. A missing one can be added for everyone. */
export const SourcePicker: React.FC<Props> = ({ value, onChange }) => {
  const queryClient = useQueryClient();
  const [typed, setTyped] = useState(value);
  const query = useQuery({ queryKey: ['leads', 'sources'], queryFn: getLeadSources, staleTime: 5 * 60 * 1000 });
  const options = useMemo(() => {
    const list = query.data?.length ? query.data.map((source) => source.label) : Object.values(CRM_SOURCE_LABEL);
    // Keep a source saved earlier, or brought in by the lead, even when it is not on the list.
    return [...new Set(value ? [...list, value] : list)];
  }, [query.data, value]);
  const add = useMutation({
    mutationFn: (name: string) => addLeadSource(name),
    onSuccess: ({ source, created }) => {
      onChange(source.label);
      queryClient.invalidateQueries({ queryKey: ['leads', 'sources'] });
      toast.success(created ? `Source "${source.label}" added for everyone` : `Using "${source.label}"`);
    },
    onError: () => toast.error('Could not add that source.'),
  });
  const name = typed.trim();

  return (
    <Autocomplete
      size="small"
      options={options}
      value={value || null}
      onChange={(_event, next) => onChange(next || '')}
      inputValue={typed}
      onInputChange={(_event, next) => setTyped(next)}
      noOptionsText={
        name.length >= 2 ? (
          <Button size="small" onMouseDown={(event) => event.preventDefault()} onClick={() => add.mutate(name)} disabled={add.isPending}>
            {add.isPending ? 'Adding…' : `Add "${name}" as a source`}
          </Button>
        ) : (
          'No source found'
        )
      }
      renderInput={(params) => <TextField {...params} label="Source" placeholder="Search or add a source" />}
    />
  );
};

/** Suggests names from our project list while typing. Any other name can still be typed. */
export const ProjectNameField: React.FC<Props> = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setTerm(value.trim()), 250);
    return () => clearTimeout(timer);
  }, [value]);
  const query = useQuery({
    queryKey: ['sales-projects', 'options', term],
    queryFn: () => searchSalesProjects(term, 20),
    enabled: open,
    staleTime: 60 * 1000,
  });
  const names = useMemo(() => [...new Set((query.data || []).map((project) => project.title))], [query.data]);

  return (
    <Autocomplete
      freeSolo
      size="small"
      options={names}
      open={open && names.length > 0}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      // The server already matched the typed words.
      filterOptions={(list) => list}
      // Nothing is picked by itself: what the person typed stays unless they choose a name.
      autoHighlight={false}
      clearOnBlur={false}
      selectOnFocus={false}
      value={value}
      inputValue={value}
      onInputChange={(_event, next) => onChange(next)}
      renderInput={(params) => (
        <TextField
          {...params}
          label="Project"
          placeholder="Type or pick a project"
          inputProps={{ ...params.inputProps, maxLength: 200 }}
        />
      )}
    />
  );
};
