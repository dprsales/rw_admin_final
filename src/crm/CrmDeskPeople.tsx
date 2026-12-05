import React, { useEffect, useMemo, useState } from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import Chip from '@mui/material/Chip';
import TextField from '@mui/material/TextField';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import {
  CRM_ROLE_LABELS,
  CRM_ROLES,
  type CrmRole,
} from './crmRoles';
import type { CrmDeskPerson, CrmDeskProject } from '../api/services';

const deskMui = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#C5A46D' },
    background: { paper: '#14181F', default: '#0F1217' },
    text: { primary: '#ECEEF2', secondary: '#8B939F' },
    divider: '#262B33',
  },
  shape: { borderRadius: 6 },
  typography: { fontFamily: 'inherit', fontSize: 13 },
  components: {
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          background: '#1A1F27',
          '& fieldset': { borderColor: '#262B33' },
          '&:hover fieldset': { borderColor: '#C5A46D' },
          '&.Mui-focused fieldset': { borderColor: '#C5A46D' },
        },
        input: { padding: '8px 10px', fontSize: 13 },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          height: 24,
          background: '#1A1F27',
          border: '1px solid #262B33',
          color: '#ECEEF2',
          borderRadius: 6,
        },
        deleteIcon: { color: '#8B939F', fontSize: 16 },
      },
    },
    MuiAutocomplete: {
      styleOverrides: {
        paper: { background: '#14181F', border: '1px solid #262B33' },
        option: { fontSize: 13 },
        listbox: { padding: 4 },
      },
    },
  },
});

type Patch = {
  crmRole?: string;
  reportsToUserId?: string | null;
  crmProjectIds?: string[];
};

function seatLabel(role: string) {
  return CRM_ROLE_LABELS[role as CrmRole] || role;
}

function DeskEditor({
  person,
  managers,
  projects,
  busy,
  saved,
  error,
  onSave,
}: {
  person: CrmDeskPerson;
  managers: CrmDeskPerson[];
  projects: CrmDeskProject[];
  busy: boolean;
  saved: boolean;
  error: boolean;
  onSave: (patch: Patch) => void;
}) {
  const [role, setRole] = useState(person.crmRole || 'salesperson');
  const [boss, setBoss] = useState(person.reportsToUserId || '');
  const [picked, setPicked] = useState<CrmDeskProject[]>([]);

  useEffect(() => {
    setRole(person.crmRole || 'salesperson');
    setBoss(person.reportsToUserId || '');
    const allowed = new Set(person.crmProjectIds || []);
    setPicked(projects.filter((row) => allowed.has(row._id)));
  }, [person._id, person.crmRole, person.reportsToUserId, person.crmProjectIds, projects]);

  const reports = managers.filter((row) => row._id !== person._id);

  return (
    <div className="crm-access__editor">
      <header className="crm-access__who">
        <h3>{person.name || person.email}</h3>
        <p>{person.email}</p>
      </header>

      <label className="crm-access__field" htmlFor={`seat-${person._id}`}>
        Seat
        <select
          id={`seat-${person._id}`}
          className="crm-pref__control"
          value={role}
          disabled={busy}
          onChange={(e) => setRole(e.target.value)}
        >
          {CRM_ROLES.map((item) => (
            <option key={item} value={item}>
              {CRM_ROLE_LABELS[item]}
            </option>
          ))}
        </select>
      </label>

      <label className="crm-access__field" htmlFor={`boss-${person._id}`}>
        Reports to
        <select
          id={`boss-${person._id}`}
          className="crm-pref__control"
          value={boss}
          disabled={busy}
          onChange={(e) => setBoss(e.target.value)}
        >
          <option value="">None</option>
          {reports.map((row) => (
            <option key={row._id} value={row._id}>
              {row.name || row.email} ({seatLabel(row.crmRole)})
            </option>
          ))}
        </select>
      </label>

      <div className="crm-access__field">
        <span id={`projects-label-${person._id}`}>Projects they may work</span>
        <ThemeProvider theme={deskMui}>
          <Autocomplete
            multiple
            disableCloseOnSelect
            options={projects}
            value={picked}
            onChange={(_e, next) => setPicked(next)}
            getOptionLabel={(row) => row.name}
            isOptionEqualToValue={(a, b) => a._id === b._id}
            disabled={busy}
            noOptionsText="No matching project"
            renderTags={(value, getTagProps) =>
              value.map((row, index) => {
                const { key, ...tagProps } = getTagProps({ index });
                return <Chip key={key} label={row.name} size="small" {...tagProps} />;
              })
            }
            renderInput={(params) => (
              <TextField
                {...params}
                placeholder={picked.length ? 'Add another' : 'Search and add a project'}
                inputProps={{
                  ...params.inputProps,
                  'aria-labelledby': `projects-label-${person._id}`,
                }}
              />
            )}
          />
        </ThemeProvider>
        <em className="crm-access__hint">
          {picked.length
            ? `${picked.length} project${picked.length === 1 ? '' : 's'} locked to this person.`
            : 'None selected. They still only see leads assigned to them, on any project.'}
        </em>
      </div>

      <div className="crm-access__save">
        <button
          type="button"
          className="crm-btn"
          disabled={busy}
          onClick={() =>
            onSave({
              crmRole: role,
              reportsToUserId: boss || null,
              crmProjectIds: picked.map((row) => row._id),
            })
          }
        >
          {busy ? 'Saving…' : 'Save'}
        </button>
        {saved ? <span className="crm-access__ok">Saved</span> : null}
        {error ? <span className="crm-access__err">Could not save. Try again.</span> : null}
      </div>
    </div>
  );
}

export default function CrmDeskPeople({
  people,
  projects,
  busy,
  saved,
  savedUserId,
  error,
  loading,
  loadError,
  onSave,
}: {
  people: CrmDeskPerson[];
  projects: CrmDeskProject[];
  busy: boolean;
  saved: boolean;
  savedUserId?: string;
  error: boolean;
  loading: boolean;
  loadError: boolean;
  onSave: (userId: string, patch: Patch) => void;
}) {
  const closers = useMemo(() => {
    const desk = people.filter((row) => row.usertype === 'sales' || row.usertype === 'marketing');
    return desk.length ? desk : people;
  }, [people]);

  const managers = people.filter(
    (row) =>
      row.crmRole === 'sales_manager' ||
      row.crmRole === 'sales_team_lead' ||
      row.crmRole === 'crm_admin',
  );

  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return closers;
    return closers.filter((row) => {
      const blob = `${row.name} ${row.email} ${row.crmRole}`.toLowerCase();
      return blob.includes(needle);
    });
  }, [closers, query]);

  useEffect(() => {
    if (!selectedId && filtered[0]) setSelectedId(filtered[0]._id);
    if (selectedId && !filtered.some((row) => row._id === selectedId) && filtered[0]) {
      setSelectedId(filtered[0]._id);
    }
  }, [filtered, selectedId]);

  const selected = filtered.find((row) => row._id === selectedId) || null;

  if (loading) {
    return <p className="crm-settings-group__hint">Loading people…</p>;
  }
  if (loadError) {
    return (
      <p className="crm-settings-callout">Could not load people. Confirm you are signed in as admin.</p>
    );
  }
  if (!closers.length) {
    return (
      <p className="crm-settings-group__hint">
        No sales accounts yet. Create the login in Ops People, then assign projects here.
      </p>
    );
  }

  return (
    <div className="crm-access">
      <div className="crm-access__list">
        <label className="crm-access__search">
          <span className="crm-sr">Find a person</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a person"
            autoComplete="off"
          />
        </label>
        <ul className="crm-access__people" role="listbox" aria-label="People">
          {filtered.map((row) => {
            const count = row.crmProjectIds?.length || 0;
            return (
              <li key={row._id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={row._id === selectedId}
                  className={`crm-access__person${row._id === selectedId ? ' is-on' : ''}`}
                  onClick={() => setSelectedId(row._id)}
                >
                  <strong>{row.name || row.email}</strong>
                  <span>
                    {seatLabel(row.crmRole)}
                    {' · '}
                    {count ? `${count} project${count === 1 ? '' : 's'}` : 'All projects'}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {selected ? (
        <DeskEditor
          key={selected._id}
          person={selected}
          managers={managers}
          projects={projects}
          busy={busy}
          saved={saved && savedUserId === selected._id}
          error={error && savedUserId === selected._id}
          onSave={(patch) => onSave(selected._id, patch)}
        />
      ) : (
        <p className="crm-access__empty">Pick a person, then add their projects.</p>
      )}
    </div>
  );
}
