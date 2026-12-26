import React, { useId, useState } from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import TextField from '@mui/material/TextField';
import { ThemeProvider } from '@mui/material/styles';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import CrmSelect from './CrmSelect';
import JobRoleField from '../Components/Inputs/JobRoleField';
import { accessSummary } from './CrmAccessGuide';
import { CRM_SCREEN_ROUTE, optionalScreens } from './crmAccess';
import { deskMui } from './crmMuiTheme';
import { COMPANY_DOMAIN, fullEmail } from '../utils/companyEmail';
import { ROLE_LABELS, type UserRole } from '../utils/roles';
import { CRM_ROLE_LABELS, CRM_ROLES, type CrmNavKey, type CrmRole } from './crmRoles';
import {
  createCrmPerson,
  changeUserEmail,
  resetUserPassword,
  setCrmPersonAccess,
  type CrmDeskPerson,
  type CrmDeskProject,
} from '../api/services';

const SCREEN_TEXT: Partial<Record<CrmNavKey, { name: string; what: string }>> = {
  dashboard: { name: 'Dashboard', what: 'Numbers for the leads they can see' },
  pipeline: { name: 'Pipeline', what: 'Leads by stage' },
  team: { name: 'Team', what: 'Their people and workload' },
  projects: { name: 'Projects', what: 'Leads by project' },
  settings: { name: 'Settings', what: 'Manage people, access and projects' },
};

/** Every optional screen of an access level, as the routes the server saves. */
export const allScreens = (role: CrmRole) => optionalScreens(role).map((k) => CRM_SCREEN_ROUTE[k]);

/** View or edit, and which screens they open. Can only narrow the access level, never widen it. */
export const AccessFields: React.FC<{
  role: CrmRole;
  screens: string[];
  canEdit: boolean;
  onScreens: (next: string[]) => void;
  onCanEdit: (next: boolean) => void;
  disabled?: boolean;
}> = ({ role, screens, canEdit, onScreens, onCanEdit, disabled }) => {
  const id = useId();
  return (
    <fieldset className="crm-grant" disabled={disabled}>
      <legend>What they can do</legend>
      <div className="crm-grant__mode">
        {[
          { on: true, name: 'View and edit', what: 'Log calls, add notes, move stages' },
          { on: false, name: 'View only', what: 'Read leads, change nothing' },
        ].map((m) => (
          <label key={m.name} className={canEdit === m.on ? 'is-on' : undefined}>
            <input type="radio" name={`${id}-mode`} checked={canEdit === m.on} onChange={() => onCanEdit(m.on)} />
            <span>
              <strong>{m.name}</strong>
              <small>{m.what}</small>
            </span>
          </label>
        ))}
      </div>
      <p className="crm-grant__sub">Screens they open. My Day and Leads are always on.</p>
      <div className="crm-grant__screens">
        {optionalScreens(role).map((key) => {
          const route = CRM_SCREEN_ROUTE[key];
          return (
            <label key={key}>
              <input
                type="checkbox"
                checked={screens.includes(route)}
                onChange={(e) => onScreens(e.target.checked ? [...screens, route] : screens.filter((s) => s !== route))}
              />
              <span>
                <strong>{SCREEN_TEXT[key]?.name}</strong>
                <small>{SCREEN_TEXT[key]?.what}</small>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
};

export const projectHint = (count: number) =>
  count ? 'Leads, pipeline and dashboard all stay inside these.' : 'Leave empty for every project.';

/** "Reports to" choices: leadership first, then sales managers and leads, each with their role. */
export const bossOptions = (managers: CrmDeskPerson[]) => {
  const office = (p: CrmDeskPerson) => p.usertype !== 'sales' && p.usertype !== 'marketing';
  const role = (p: CrmDeskPerson) =>
    p.jobRole || (office(p) ? ROLE_LABELS[p.usertype as UserRole] : CRM_ROLE_LABELS[p.crmRole as CrmRole]) || '';
  return [
    { value: '', label: 'Nobody' },
    ...[...managers]
      .sort((a, b) => Number(office(b)) - Number(office(a)) || (a.name || a.email).localeCompare(b.name || b.email))
      .map((p) => ({ value: p._id, label: [p.name || p.email, role(p)].filter(Boolean).join(' · ') })),
  ];
};

export const SEAT_OPTIONS = CRM_ROLES.map((r) => ({ value: r, label: CRM_ROLE_LABELS[r] }));

export function apiMessage(error: unknown, fallback: string): string {
  const raw = (error as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  if (Array.isArray(raw)) return raw.map(String).join('. ');
  return typeof raw === 'string' && raw ? raw : fallback;
}

/** 12 characters, without the ones people misread (0 O 1 l I). */
function makePassword(): string {
  const set = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint32Array(12)), (n) => set[n % set.length]).join('');
}

/** Dialog in the desk's own look. It mounts inside the desk so the desk colours apply. */
const DeskDialog: React.FC<{
  title: string;
  sub?: string;
  onClose: () => void;
  busy?: boolean;
  children: React.ReactNode;
}> = ({ title, sub, onClose, busy, children }) => (
  <ThemeProvider theme={deskMui}>
    <Dialog
      open
      fullWidth
      maxWidth={false}
      onClose={() => (busy ? undefined : onClose())}
      container={() => document.querySelector('.crm-root')}
      aria-labelledby="crm-dialog-title"
      PaperProps={{ className: 'crm-dialog' }}
    >
      <header className="crm-dialog__head">
        <h2 id="crm-dialog-title">{title}</h2>
        {sub ? <p>{sub}</p> : null}
      </header>
      {children}
    </Dialog>
  </ThemeProvider>
);

const PasswordField: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => (
  <div className="crm-form__field crm-form__field--wide">
    <label htmlFor="crm-new-password">Password</label>
    <div className="crm-dialog__pass">
      <input
        id="crm-new-password"
        type="text"
        value={value}
        maxLength={72}
        autoComplete="new-password"
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
        placeholder="At least 8 characters"
      />
      <button type="button" className="crm-btn crm-btn--ghost" onClick={() => onChange(makePassword())}>
        Generate
      </button>
    </div>
  </div>
);

/** Shown once after a login is made or changed: the password is stored scrambled afterwards. */
const SignInDetails: React.FC<{ message: string; email: string; password: string; onClose: () => void }> = ({
  message,
  email,
  password,
  onClose,
}) => {
  const [copied, setCopied] = useState<'yes' | 'no' | ''>('');
  const text = `Sales CRM sign-in\n${window.location.origin}/crm/login\nEmail: ${email}\nPassword: ${password}`;
  return (
    <div className="crm-dialog__body">
      <p className="crm-dialog__ok" role="status">
        {message}
      </p>
      <dl className="crm-dialog__creds">
        <dt>Email</dt>
        <dd>{email}</dd>
        <dt>Password</dt>
        <dd>{password}</dd>
      </dl>
      <p className="crm-dialog__note">Share these now. The password cannot be shown again after you close this.</p>
      <footer className="crm-dialog__foot">
        <button type="button" className="crm-btn crm-btn--ghost" onClick={onClose}>
          Done
        </button>
        <button
          type="button"
          className="crm-btn"
          onClick={() =>
            navigator.clipboard.writeText(text).then(
              () => setCopied('yes'),
              () => setCopied('no'),
            )
          }
        >
          {copied === 'yes' ? 'Copied' : copied === 'no' ? 'Select and copy by hand' : 'Copy sign-in details'}
        </button>
      </footer>
    </div>
  );
};

export const ProjectsField: React.FC<{
  labelledBy: string;
  projects: CrmDeskProject[];
  value: CrmDeskProject[];
  onChange: (next: CrmDeskProject[]) => void;
  disabled?: boolean;
}> = ({ labelledBy, projects, value, onChange, disabled }) => (
  <ThemeProvider theme={deskMui}>
    <Autocomplete
      multiple
      disableCloseOnSelect
      size="small"
      options={projects}
      value={value}
      onChange={(_e, next) => onChange(next)}
      getOptionLabel={(row) => row.name}
      getOptionKey={(row) => row._id}
      isOptionEqualToValue={(a, b) => a._id === b._id}
      disabled={disabled}
      noOptionsText="No matching project"
      renderTags={(items, getTagProps) =>
        items.map((row, index) => {
          const { key, ...tagProps } = getTagProps({ index });
          return <Chip key={key} label={row.name} size="small" {...tagProps} />;
        })
      }
      renderInput={(params) => (
        <TextField
          {...params}
          placeholder={value.length ? 'Add another' : 'Any project'}
          inputProps={{ ...params.inputProps, 'aria-labelledby': labelledBy }}
        />
      )}
    />
  </ThemeProvider>
);

/** The company ending is filled in until an @ is typed. */
const CompanyEmailInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  autoFocus?: boolean;
}> = ({ value, onChange, invalid, autoFocus }) => (
  <span className="crm-email">
    <input
      type="text"
      inputMode="email"
      autoCapitalize="none"
      autoComplete="off"
      placeholder="name"
      autoFocus={autoFocus}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-invalid={invalid}
    />
    {value.includes('@') ? null : <span className="crm-email__end">{COMPANY_DOMAIN}</span>}
  </span>
);

/** Super admin: correct the email someone signs in with. */
export const EmailDialog: React.FC<{
  person: CrmDeskPerson;
  onClose: () => void;
  onDone: (text: string) => void;
}> = ({ person, onClose, onDone }) => {
  const queryClient = useQueryClient();
  const [typed, setTyped] = useState(person.email);
  const next = fullEmail(typed);
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next);
  const ready = valid && next !== person.email.toLowerCase();
  const save = useMutation({
    mutationFn: () => changeUserEmail(person._id, next),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['crm-desk'] });
      onDone(res.message);
      onClose();
    },
  });
  return (
    <DeskDialog
      title={`Change email for ${person.name || person.email}`}
      sub="They sign in again with the new email. Their password and leads stay the same."
      onClose={onClose}
      busy={save.isPending}
    >
      <form
        className="crm-dialog__body"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (ready && !save.isPending) save.mutate();
        }}
      >
        <label className="crm-form__field">
          <span>Email</span>
          <CompanyEmailInput value={typed} onChange={(v) => { save.reset(); setTyped(v); }} invalid={Boolean(typed) && !valid} autoFocus />
          {typed && !valid ? <em className="crm-dialog__err">Enter a valid email</em> : null}
        </label>
        {save.isError ? (
          <p className="crm-dialog__err" role="alert">
            {apiMessage(save.error, 'Could not change the email. Try again.')}
          </p>
        ) : null}
        <footer className="crm-dialog__foot">
          <button type="button" className="crm-btn crm-btn--ghost" onClick={onClose} disabled={save.isPending}>
            Cancel
          </button>
          <button type="submit" className="crm-btn" disabled={!ready || save.isPending}>
            {save.isPending ? 'Saving…' : 'Save email'}
          </button>
        </footer>
      </form>
    </DeskDialog>
  );
};

/** Super admin: a new salesperson login. The job role fills in the access; both can be changed. */
export const AddPersonDialog: React.FC<{
  managers: CrmDeskPerson[];
  projects: CrmDeskProject[];
  onClose: () => void;
  onAdded: (id: string) => void;
}> = ({ managers, projects, onClose, onAdded }) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [role, setRole] = useState<CrmRole>('salesperson');
  const [boss, setBoss] = useState('');
  const [jobRole, setJobRole] = useState('');
  const [screens, setScreens] = useState(() => allScreens('salesperson'));
  const [canEdit, setCanEdit] = useState(true);
  const pickRole = (next: CrmRole) => {
    setRole(next);
    setScreens(allScreens(next));
  };
  const [picked, setPicked] = useState<CrmDeskProject[]>([]);
  const [tried, setTried] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const problems = {
    name: form.name.trim().length < 2 ? 'Enter the full name' : '',
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fullEmail(form.email)) ? '' : 'Enter a valid email',
    phone: /^[6-9]\d{9}$/.test(form.phone) ? '' : 'Enter a 10 digit mobile number',
    password: form.password.length < 8 ? 'At least 8 characters. Or press Generate.' : '',
  };
  const ready = !Object.values(problems).some(Boolean);

  const add = useMutation({
    mutationFn: () =>
      createCrmPerson({
        name: form.name.trim(),
        email: fullEmail(form.email),
        phone: form.phone,
        password: form.password,
        crmRole: role,
        ...(boss ? { reportsToUserId: boss } : {}),
        crmProjectIds: picked.map((p) => p._id),
        ...(jobRole ? { jobRole } : {}),
        screens,
        canEdit,
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['crm-desk'] });
      onAdded(res._id);
    },
  });

  if (add.isSuccess) {
    return (
      <DeskDialog title="Login ready" onClose={onClose}>
        <SignInDetails
          message={add.data.message}
          email={fullEmail(form.email)}
          password={form.password}
          onClose={onClose}
        />
      </DeskDialog>
    );
  }

  const field = (
    key: 'name' | 'email' | 'phone',
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement>,
    wide = false,
  ) => (
    <label className={`crm-form__field${wide ? ' crm-form__field--wide' : ''}`}>
      <span>{label}</span>
      <input
        value={form[key]}
        onChange={(e) =>
          set(key)(key === 'phone' ? e.target.value.replace(/\D/g, '').slice(-10) : e.target.value)
        }
        aria-invalid={tried && Boolean(problems[key])}
        {...props}
      />
      {tried && problems[key] ? <em className="crm-dialog__err">{problems[key]}</em> : null}
    </label>
  );

  return (
    <DeskDialog
      title="Add a person"
      sub="They sign in to the Sales CRM with this email and password."
      onClose={onClose}
      busy={add.isPending}
    >
      <form
        className="crm-dialog__body"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          if (ready && !add.isPending) add.mutate();
        }}
      >
        <div className="crm-form">
          {field('name', 'Full name', { autoFocus: true, maxLength: 80, autoComplete: 'off' }, true)}
          <label className="crm-form__field">
            <span>Email</span>
            <CompanyEmailInput
              value={form.email}
              onChange={set('email')}
              invalid={tried && Boolean(problems.email)}
            />
            {tried && problems.email ? (
              <em className="crm-dialog__err">{problems.email}</em>
            ) : (
              <em className="crm-dialog__note">Type @ to use another address.</em>
            )}
          </label>
          {field('phone', 'Mobile', { type: 'tel', inputMode: 'numeric', autoComplete: 'off', placeholder: '10 digits' })}
          <PasswordField value={form.password} onChange={set('password')} />
          {tried && problems.password ? (
            <em className="crm-dialog__err crm-form__field--wide">{problems.password}</em>
          ) : null}
          <div className="crm-form__field crm-form__field--wide">
            <span id="add-job">Job role</span>
            <ThemeProvider theme={deskMui}>
              <JobRoleField
                salesOnly
                labelledBy="add-job"
                helperText="Their title. It fills in the access level for you."
                value={jobRole}
                onPick={(next) => {
                  setJobRole(next?.title || '');
                  if (next?.crmRole) pickRole(next.crmRole);
                }}
              />
            </ThemeProvider>
          </div>
          <div className="crm-form__field">
            <span id="add-seat">Access level</span>
            <CrmSelect
              labelledBy="add-seat"
              value={role}
              onChange={(v) => pickRole(v as CrmRole)}
              options={SEAT_OPTIONS}
            />
          </div>
          <div className="crm-form__field">
            <span id="add-boss">Reports to</span>
            <CrmSelect
              labelledBy="add-boss"
              value={boss}
              onChange={setBoss}
              options={bossOptions(managers)}
            />
          </div>
          <div className="crm-form__field crm-form__field--wide">
            <span id="add-projects">Projects (optional)</span>
            <ProjectsField labelledBy="add-projects" projects={projects} value={picked} onChange={setPicked} />
            <em className="crm-dialog__note">{projectHint(picked.length)}</em>
          </div>
          <p className="crm-means crm-form__field--wide" role="status">
            {accessSummary({
              role,
              canEdit,
              projects: picked.map((p) => p.name),
              boss: managers.find((m) => m._id === boss)?.name || '',
            })}
          </p>
          <div className="crm-form__field--wide">
            <AccessFields
              role={role}
              screens={screens}
              canEdit={canEdit}
              onScreens={setScreens}
              onCanEdit={setCanEdit}
            />
          </div>
        </div>
        {add.isError ? (
          <p className="crm-dialog__err" role="alert">
            {apiMessage(add.error, 'Could not add this person. Try again.')}
          </p>
        ) : null}
        <footer className="crm-dialog__foot">
          <button type="button" className="crm-btn crm-btn--ghost" onClick={onClose} disabled={add.isPending}>
            Cancel
          </button>
          <button type="submit" className="crm-btn" disabled={add.isPending}>
            {add.isPending ? 'Adding…' : 'Add person'}
          </button>
        </footer>
      </form>
    </DeskDialog>
  );
};

/** Super admin: a new password for someone who forgot theirs. */
export const PasswordDialog: React.FC<{ person: CrmDeskPerson; onClose: () => void }> = ({ person, onClose }) => {
  const [password, setPassword] = useState('');
  const save = useMutation({ mutationFn: () => resetUserPassword(person._id, password) });
  const name = person.name || person.email;
  if (save.isSuccess) {
    return (
      <DeskDialog title="Password changed" onClose={onClose}>
        <SignInDetails
          message={`${name} signs in with this from now on.`}
          email={person.email}
          password={password}
          onClose={onClose}
        />
      </DeskDialog>
    );
  }
  return (
    <DeskDialog
      title={`New password for ${name}`}
      sub="Their old password stops working."
      onClose={onClose}
      busy={save.isPending}
    >
      <form
        className="crm-dialog__body"
        onSubmit={(e) => {
          e.preventDefault();
          if (password.length >= 8) save.mutate();
        }}
      >
        <div className="crm-form">
          <PasswordField value={password} onChange={setPassword} />
        </div>
        {save.isError ? (
          <p className="crm-dialog__err" role="alert">
            {apiMessage(save.error, 'Could not change the password. Try again.')}
          </p>
        ) : null}
        <footer className="crm-dialog__foot">
          <button type="button" className="crm-btn crm-btn--ghost" onClick={onClose} disabled={save.isPending}>
            Cancel
          </button>
          <button type="submit" className="crm-btn" disabled={password.length < 8 || save.isPending}>
            {save.isPending ? 'Saving…' : 'Change password'}
          </button>
        </footer>
      </form>
    </DeskDialog>
  );
};

/** Super admin: someone leaves. Their sign-in stops and their open leads go to the next person. */
export const StopAccessDialog: React.FC<{
  person: CrmDeskPerson;
  others: CrmDeskPerson[];
  onClose: () => void;
  onDone: (message: string) => void;
}> = ({ person, others, onClose, onDone }) => {
  const queryClient = useQueryClient();
  const [to, setTo] = useState('');
  const name = person.name || person.email;
  const count = person.openLeads;
  const stop = useMutation({
    mutationFn: () => setCrmPersonAccess(person._id, { enabled: false, ...(to ? { moveLeadsTo: to } : {}) }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['crm-desk'] });
      void queryClient.invalidateQueries({ queryKey: ['crm'] });
      onDone(res.message);
      onClose();
    },
  });
  return (
    <DeskDialog
      title={`Stop ${name} signing in?`}
      sub="They are signed out of the CRM and the admin panel. Their notes and calls stay on the leads."
      onClose={onClose}
      busy={stop.isPending}
    >
      <div className="crm-dialog__body">
        {count ? (
          <div className="crm-form">
            <div className="crm-form__field crm-form__field--wide">
              <span id="stop-to">
                Who takes their {count.toLocaleString('en-IN')} open {count === 1 ? 'lead' : 'leads'}
              </span>
              <CrmSelect
                labelledBy="stop-to"
                value={to}
                onChange={setTo}
                options={[
                  { value: '', label: 'Nobody yet, leave unassigned' },
                  ...others.map((p) => ({ value: p._id, label: p.name || p.email })),
                ]}
              />
            </div>
          </div>
        ) : (
          <p className="crm-dialog__note">They have no open leads.</p>
        )}
        {stop.isError ? (
          <p className="crm-dialog__err" role="alert">
            {apiMessage(stop.error, 'Could not stop their sign-in. Try again.')}
          </p>
        ) : null}
        <footer className="crm-dialog__foot">
          <button type="button" className="crm-btn crm-btn--ghost" onClick={onClose} disabled={stop.isPending}>
            Cancel
          </button>
          <button
            type="button"
            className="crm-btn crm-btn--danger"
            onClick={() => stop.mutate()}
            disabled={stop.isPending}
          >
            {stop.isPending ? 'Stopping…' : 'Stop sign-in'}
          </button>
        </footer>
      </div>
    </DeskDialog>
  );
};
