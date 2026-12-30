import React, { useEffect, useState } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import CrmSelect from './CrmSelect';
import { accessSummary } from './CrmAccessGuide';
import { ROLE_LABELS, type UserRole } from '../utils/roles';
import JobRoleField from '../Components/Inputs/JobRoleField';
import { deskMui } from './crmMuiTheme';
import { CRM_ROLE_LABELS, isCrmLeadership, type CrmRole } from './crmRoles';
import { isSuperAdmin } from './crmAccess';
import { apiMessage } from './CrmDeskDialog';
import {
  AccessFields,
  AddPersonDialog,
  allScreens,
  bossOptions,
  EmailDialog, PasswordDialog,
  projectHint,
  ProjectsField,
  SEAT_OPTIONS,
  StopAccessDialog,
} from './CrmPeopleDialogs';
import {
  getCrmDesk,
  setCrmPersonAccess,
  updateCrmDeskPerson,
  type CrmDeskPerson,
  type CrmDeskProject,
} from '../api/services';

const seatLabel = (role: string) => CRM_ROLE_LABELS[role as CrmRole] || role;
const onSalesDesk = (p: CrmDeskPerson) => p.usertype === 'sales' || p.usertype === 'marketing';
const roleText = (p: CrmDeskPerson) =>
  p.jobRole || (onSalesDesk(p) ? seatLabel(p.crmRole) : ROLE_LABELS[p.usertype as UserRole] || p.usertype);
const projectText = (p: CrmDeskPerson) =>
  !onSalesDesk(p) || !p.crmProjectIds.length
    ? 'Any project'
    : `${p.crmProjectIds.length} project${p.crmProjectIds.length === 1 ? '' : 's'}`;

/** Someone whose CRM access comes from their office login. Shown here, changed in admin Users. */
const OfficePerson: React.FC<{ person: CrmDeskPerson }> = ({ person }) => {
  const leader = isCrmLeadership(person.crmRole);
  return (
    <div className="crm-access__editor">
      <header className="crm-access__who">
        <h3>{person.name || person.email}</h3>
        <p>{[person.email, person.phone].filter(Boolean).join(' · ')}</p>
        <p>
          {roleText(person)} · {person.openLeads.toLocaleString('en-IN')} open {person.openLeads === 1 ? 'lead' : 'leads'}
        </p>
      </header>
      <p className="crm-means">
        {leader
          ? `${person.canEdit === false ? 'They can see every lead on every project.' : 'They see and work every lead on every project, and can assign them.'} This comes with their office role, so project picks do not limit it.`
          : 'They were given the CRM from the admin panel. Their screens are picked there, one by one.'}
      </p>
      {isSuperAdmin() ? (
        <div>
          <Link to="/users" className="crm-btn crm-btn--ghost">
            Change in admin Users
          </Link>
        </div>
      ) : (
        <p className="crm-access__hint">Only a super admin can change this.</p>
      )}
    </div>
  );
};

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));

const Editor: React.FC<{
  person: CrmDeskPerson;
  people: CrmDeskPerson[];
  managers: CrmDeskPerson[];
  projects: CrmDeskProject[];
  readOnly: boolean;
}> = ({ person, people, managers, projects, readOnly }) => {
  const queryClient = useQueryClient();
  const superAdmin = isSuperAdmin();
  const [role, setRole] = useState(person.crmRole || 'salesperson');
  const [boss, setBoss] = useState(person.reportsToUserId || '');
  const [jobRole, setJobRole] = useState(person.jobRole || '');
  const savedScreens = person.screens
    ? allScreens((person.crmRole || 'salesperson') as CrmRole).filter((s) => person.screens!.includes(s))
    : allScreens((person.crmRole || 'salesperson') as CrmRole);
  const [screens, setScreens] = useState(savedScreens);
  const [canEdit, setCanEdit] = useState(person.canEdit !== false);
  const pickRole = (next: string) => {
    setRole(next);
    setScreens(allScreens(next as CrmRole));
  };
  const accessChanged =
    superAdmin &&
    (role !== (person.crmRole || 'salesperson') || canEdit !== (person.canEdit !== false) || !sameIds(screens, savedScreens));
  const [picked, setPicked] = useState(projects.filter((p) => person.crmProjectIds.includes(p._id)));
  const [dialog, setDialog] = useState<'email' | 'password' | 'stop' | ''>('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const name = person.name || person.email;

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['crm-desk'] });
  const save = useMutation({
    mutationFn: () =>
      updateCrmDeskPerson(person._id, {
        crmRole: role,
        reportsToUserId: boss || null,
        crmProjectIds: picked.map((p) => p._id),
        ...(superAdmin && jobRole !== (person.jobRole || '') ? { jobRole } : {}),
        ...(accessChanged ? { screens, canEdit } : {}),
      }),
    onSuccess: () => {
      setMessage({
        ok: true,
        text: accessChanged ? 'Saved. They see new screens after signing in again.' : 'Saved',
      });
      refresh();
    },
    onError: (e) => setMessage({ ok: false, text: apiMessage(e, 'Could not save. Try again.') }),
  });
  const allow = useMutation({
    mutationFn: () => setCrmPersonAccess(person._id, { enabled: true }),
    onSuccess: (res) => {
      setMessage({ ok: true, text: res.message });
      refresh();
    },
    onError: (e) => setMessage({ ok: false, text: apiMessage(e, 'Could not allow sign-in. Try again.') }),
  });

  const changed =
    accessChanged ||
    jobRole !== (person.jobRole || '') ||
    role !== (person.crmRole || 'salesperson') ||
    boss !== (person.reportsToUserId || '') ||
    !sameIds(
      picked.map((p) => p._id),
      person.crmProjectIds.filter((id) => projects.some((p) => p._id === id)),
    );
  const bosses = managers.filter((m) => m._id !== person._id);
  const locked = readOnly || !person.active;

  return (
    <div className="crm-access__editor">
      <header className="crm-access__who">
        <h3>{name}</h3>
        <p>{[person.email, person.phone].filter(Boolean).join(' · ')}</p>
        <p>
          {!person.active ? 'Sign-in stopped' : person.crmLogin === false ? 'CRM login is off' : 'Can sign in'}
          {' · '}
          {person.openLeads.toLocaleString('en-IN')} open {person.openLeads === 1 ? 'lead' : 'leads'}
        </p>
      </header>

      <div className="crm-access__field">
        <span id={`job-${person._id}`}>Job role</span>
        <ThemeProvider theme={deskMui}>
          <JobRoleField
            salesOnly={person.usertype === 'sales'}
            labelledBy={`job-${person._id}`}
            value={jobRole}
            disabled={locked || !superAdmin}
            onPick={(next) => {
              setJobRole(next?.title || '');
              if (next?.crmRole) pickRole(next.crmRole);
            }}
          />
        </ThemeProvider>
      </div>

      <div className="crm-access__pair">
        <div className="crm-access__field">
          <span id={`seat-${person._id}`}>Access level</span>
          <CrmSelect
            labelledBy={`seat-${person._id}`}
            value={role}
            disabled={locked}
            onChange={pickRole}
            options={SEAT_OPTIONS}
          />
        </div>
        <div className="crm-access__field">
          <span id={`boss-${person._id}`}>Reports to</span>
          <CrmSelect
            labelledBy={`boss-${person._id}`}
            value={bosses.some((m) => m._id === boss) ? boss : ''}
            disabled={locked}
            onChange={setBoss}
            options={bossOptions(bosses)}
          />
        </div>
      </div>
      <div className="crm-access__field">
        <span id={`projects-${person._id}`}>Projects they may work</span>
        <ProjectsField
          labelledBy={`projects-${person._id}`}
          projects={projects}
          value={picked}
          onChange={setPicked}
          disabled={locked}
        />
        <em className="crm-access__hint">
          {projectHint(picked.length)}
        </em>
      </div>

      <p className="crm-means">
        {accessSummary({
          role: role as CrmRole,
          marketing: person.usertype === 'marketing',
          canEdit,
          projects: picked.map((p) => p.name),
          boss: bosses.find((m) => m._id === boss)?.name || '',
        })}
      </p>

      {superAdmin ? (
        <AccessFields
          role={role as CrmRole}
          screens={screens}
          canEdit={canEdit}
          onScreens={setScreens}
          onCanEdit={setCanEdit}
          disabled={locked}
        />
      ) : null}

      <div className="crm-access__save">
        {readOnly ? (
          <span className="crm-access__hint">You can view this but not change it.</span>
        ) : (
          <button
            type="button"
            className="crm-btn"
            disabled={!person.active || !changed || save.isPending}
            onClick={() => save.mutate()}
          >
            {save.isPending ? 'Saving…' : 'Save'}
          </button>
        )}
        {message && !(message.text.startsWith('Saved') && changed) ? (
          <span className={message.ok ? 'crm-access__ok' : 'crm-access__err'} role="status">
            {message.text}
          </span>
        ) : null}
      </div>

      {superAdmin ? (
        <div className="crm-access__signin">
          <div>
            <strong>Sign-in</strong>
            <p>{person.active ? 'Correct a wrong email, reset a forgotten password, or stop access when someone leaves.' : 'They cannot open the CRM or admin panel.'}</p>
          </div>
          <div className="crm-access__signin-btns">
            <button type="button" className="crm-btn crm-btn--ghost" onClick={() => setDialog('email')}>
              Change email
            </button>
            <button type="button" className="crm-btn crm-btn--ghost" onClick={() => setDialog('password')}>
              New password
            </button>
            {person.active ? (
              <button type="button" className="crm-btn crm-btn--ghost is-danger" onClick={() => setDialog('stop')}>
                Stop sign-in
              </button>
            ) : (
              <button type="button" className="crm-btn" disabled={allow.isPending} onClick={() => allow.mutate()}>
                {allow.isPending ? 'Allowing…' : 'Allow sign-in'}
              </button>
            )}
          </div>
        </div>
      ) : null}

      {dialog === 'email' ? (
        <EmailDialog
          person={person}
          onClose={() => setDialog('')}
          onDone={(text) => setMessage({ ok: true, text })}
        />
      ) : null}
      {dialog === 'password' ? <PasswordDialog person={person} onClose={() => setDialog('')} /> : null}
      {dialog === 'stop' ? (
        <StopAccessDialog
          person={person}
          others={people.filter((p) => p.active && p.usertype === 'sales' && p._id !== person._id)}
          onClose={() => setDialog('')}
          onDone={(text) => setMessage({ ok: true, text })}
        />
      ) : null}
    </div>
  );
};

/** People on the sales desk: who they are, their job role, access, manager, projects and sign-in. */
const CrmDeskPeople: React.FC<{
  readOnly: boolean;
  adding: boolean;
  onAddClose: () => void;
  /** Open on this person, from Team or admin Users. */
  startWith?: string;
}> = ({ readOnly, adding, onAddClose, startWith }) => {
  const desk = useQuery({ queryKey: ['crm-desk'], queryFn: getCrmDesk });
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(startWith || '');

  const all = desk.data?.people || [];
  const projects = desk.data?.projects || [];
  // Everyone who can open the CRM, plus the whole sales desk even when their login is off.
  const staff = all.filter((p) => onSalesDesk(p) || p.crmLogin !== false);
  const managers = all.filter((p) => p.active && isCrmLeadership(p.crmRole));
  const needle = query.trim().toLowerCase();
  const shown = staff
    .filter((p) => !needle || `${p.name} ${p.email} ${p.phone} ${roleText(p)} ${seatLabel(p.crmRole)}`.toLowerCase().includes(needle))
    .sort((a, b) => Number(onSalesDesk(b)) - Number(onSalesDesk(a)) || Number(b.active) - Number(a.active) || (a.name || a.email).localeCompare(b.name || b.email));
  const selected = shown.find((p) => p._id === selectedId) || shown[0];

  useEffect(() => {
    if (selected && selected._id !== selectedId && !adding) setSelectedId(selected._id);
  }, [selected, selectedId, adding]);

  return (
    <>
      {desk.isPending ? (
        <div className="crm-skel crm-access__skel" aria-label="Loading people" />
      ) : desk.isError ? (
        <p className="crm-access__empty" role="alert">
          {apiMessage(desk.error, 'Could not load people. Check your connection, then refresh.')}
        </p>
      ) : !staff.length ? (
        <p className="crm-access__empty">
          Nobody has CRM access yet.{isSuperAdmin() ? ' Press Add person to make the first login.' : ''}
        </p>
      ) : (
        <>
        {startWith && !staff.some((p) => p._id === startWith) ? (
          <p className="crm-access__empty">That person cannot open the CRM. Give them CRM access in admin Users.</p>
        ) : null}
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
            <ul className="crm-access__people">
              {shown.map((p, i) => (
                <li key={p._id}>
                  {i === 0 || onSalesDesk(p) !== onSalesDesk(shown[i - 1]) ? (
                    <h3 className="crm-access__group">{onSalesDesk(p) ? 'Sales and marketing' : 'Leadership and office'}</h3>
                  ) : null}
                  <button
                    type="button"
                    aria-pressed={p._id === selected?._id}
                    className={`crm-access__person${p._id === selected?._id ? ' is-on' : ''}${p.active ? '' : ' is-off'}`}
                    onClick={() => setSelectedId(p._id)}
                  >
                    <strong>{p.name || p.email}</strong>
                    <span>
                      {!p.active ? 'Sign-in stopped' : p.crmLogin === false ? 'CRM login is off' : roleText(p)}
                      {' · '}
                      {projectText(p)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {!shown.length ? <p className="crm-access__empty">Nobody matches “{query}”.</p> : null}
          </div>
          {selected && !onSalesDesk(selected) ? (
            <OfficePerson key={selected._id} person={selected} />
          ) : selected ? (
            <Editor
              key={selected._id}
              person={selected}
              people={all}
              managers={managers}
              projects={projects}
              readOnly={readOnly}
            />
          ) : null}
        </div>
        </>
      )}
      {adding && desk.data ? (
        <AddPersonDialog
          managers={managers}
          projects={projects}
          onClose={onAddClose}
          onAdded={(id) => {
            setQuery('');
            setSelectedId(id);
          }}
        />
      ) : null}
    </>
  );
};

export default CrmDeskPeople;
