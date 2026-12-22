import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import CallRoundedIcon from '@mui/icons-material/CallRounded';
import EditNoteRoundedIcon from '@mui/icons-material/EditNoteRounded';
import PersonAddAlt1RoundedIcon from '@mui/icons-material/PersonAddAlt1Rounded';
import PersonOffRoundedIcon from '@mui/icons-material/PersonOffRounded';
import SyncAltRoundedIcon from '@mui/icons-material/SyncAltRounded';
import CallReceivedRoundedIcon from '@mui/icons-material/CallReceivedRounded';
import type { LeadershipDashboard } from '../api/services';
import { STAGE_LABEL } from '../Pages/Leads/Leads';
import { leadSourceLabel } from './crmLeadRows';
import { CALL_OUTCOMES } from './CrmLeadWork';

type Item = LeadershipDashboard['activity'][number];
/** One line on screen. A note saved with a stage move or call sits inside that line. */
type Entry = Item & { also: Item[] };

const ICON = {
  new: CallReceivedRoundedIcon,
  call: CallRoundedIcon,
  note: EditNoteRoundedIcon,
  stage: SyncAltRoundedIcon,
  owner: PersonAddAlt1RoundedIcon,
  unowned: PersonOffRoundedIcon,
};
const VIEWS = [
  { key: 'all', label: 'All' },
  { key: 'team', label: 'Team updates' },
  { key: 'new', label: 'New leads' },
] as const;
const FIRST = 7;
const NEAR = 10 * 60_000;

function joinEntries(items: Item[]): Entry[] {
  const out: Entry[] = [];
  items.forEach((x) => {
    const last = out[out.length - 1];
    const joins =
      last &&
      last.kind !== 'new' &&
      x.kind !== 'new' &&
      last.count === 1 &&
      x.count === 1 &&
      last.leadId === x.leadId &&
      last.who === x.who &&
      Date.parse(last.at) - Date.parse(x.at) < NEAR &&
      (last.kind === 'note') !== (x.kind === 'note') &&
      !last.also.length;
    if (!joins) out.push({ ...x, also: [] });
    // The action leads the line; its note sits under it.
    else if (last.kind === 'note') out[out.length - 1] = { ...x, at: last.at, also: [last] };
    else last.also.push(x);
  });
  return out;
}

const dayKey = (at: string | number) =>
  new Date(at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
function dayName(at: string) {
  const key = dayKey(at);
  if (key === dayKey(Date.now())) return 'Today';
  if (key === dayKey(Date.now() - 864e5)) return 'Yesterday';
  return new Date(at).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  });
}
function clock(at: string) {
  const mins = Math.max(0, Math.floor((Date.now() - Date.parse(at)) / 60e3));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  return new Date(at).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

const Note: React.FC<{ text: string }> = ({ text }) => {
  const [open, setOpen] = useState(false);
  const body = text.replace(/\s+/g, ' ');
  if (body.length <= 90) return <p className="crm-act__note">{body}</p>;
  return (
    <button
      type="button"
      className={`crm-act__note${open ? ' is-open' : ''}`}
      aria-expanded={open}
      onClick={() => setOpen(!open)}
    >
      <span>{open ? text : body}</span>
      <em>{open ? 'Show less' : 'Read more'}</em>
    </button>
  );
};

/** What happened last across the leads: arrivals, calls, stage moves, notes and assignments. */
const CrmActivityFeed: React.FC<{ data?: LeadershipDashboard }> = ({ data }) => {
  const [view, setView] = useState<(typeof VIEWS)[number]['key']>('all');
  const [all, setAll] = useState(false);
  const names = new Map((data?.options.sources || []).map((x) => [x.key, leadSourceLabel(x)]));
  const entries = joinEntries(data?.activity || []).filter(
    (x) => view === 'all' || (x.kind === 'new') === (view === 'new'),
  );
  const shown = all ? entries : entries.slice(0, FIRST);

  const say = (x: Entry) => {
    const who = <strong>{x.who || 'Someone'}</strong>;
    const lead =
      x.count > 1 ? (
        <strong>{x.count} leads</strong>
      ) : (
        <Link to={`/crm/leads/${x.leadId}`}>{x.leadName || 'a lead'}</Link>
      );
    switch (x.kind) {
      case 'new':
        return <>{lead} came in</>;
      case 'call':
        return <>{who} called {lead}</>;
      case 'stage':
        return <>{who} moved {lead}</>;
      case 'owner':
        return <>{who} assigned {lead}</>;
      case 'unowned':
        return <>{who} took the owner off {lead}</>;
      default:
        return <>{who} wrote a note on {lead}</>;
    }
  };
  const tag = (x: Entry) => {
    if (x.kind === 'new') return names.get(x.value) || 'Source not set';
    if (x.kind === 'call') return CALL_OUTCOMES.find((o) => o.value === x.value)?.label || '';
    if (x.kind === 'stage') return (STAGE_LABEL as Record<string, string>)[x.value] || x.value;
    return x.kind === 'owner' ? x.value : '';
  };

  return (
    <section className="crm-dsh-card crm-act" aria-labelledby="ld-feed">
      <header className="crm-dsh-card__head">
        <div>
          <h2 id="ld-feed">Latest activity</h2>
          <p>Refreshed every minute</p>
        </div>
      </header>
      <div className="crm-act__views">
        <div className="crm-seg" role="group" aria-label="What to show">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              className={`crm-seg__btn${view === v.key ? ' is-on' : ''}`}
              aria-pressed={view === v.key}
              onClick={() => {
                setView(v.key);
                setAll(false);
              }}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>
      {!data ? (
        <div className="crm-skel crm-ld-skel is-tall" role="status" aria-label="Loading" />
      ) : !entries.length ? (
        <p className="crm-dsh-empty">
          {view === 'team' ? 'Nobody has worked on these leads yet.' : 'Nothing here yet.'}
        </p>
      ) : (
        <ol className="crm-act__list" tabIndex={0} aria-label="Latest activity, newest first">
          {shown.map((x, i) => {
            const Icon = ICON[x.kind];
            const label = tag(x);
            const day = dayName(x.at);
            const notes = [x, ...x.also].map((n) => n.note).filter(Boolean);
            return (
              <React.Fragment key={`${x.kind}-${x.leadId}-${x.at}`}>
                {!i || dayName(shown[i - 1].at) !== day ? (
                  <li className="crm-act__day">{day}</li>
                ) : null}
                <li className={`crm-act__item is-${x.kind}`}>
                  <span className="crm-act__icon" aria-hidden="true">
                    <Icon fontSize="inherit" />
                  </span>
                  <div className="crm-act__body">
                    <p className="crm-act__line">{say(x)}</p>
                    <p className="crm-act__meta">
                      {label ? (
                        <span className="crm-act__tag">
                          {x.kind === 'stage' || x.kind === 'owner' ? (
                            <ArrowForwardRoundedIcon fontSize="inherit" aria-label="to" />
                          ) : null}
                          {label}
                        </span>
                      ) : null}
                      <time dateTime={x.at} title={new Date(x.at).toLocaleString('en-IN')}>
                        {clock(x.at)}
                      </time>
                    </p>
                    {notes.map((n) => (
                      <Note key={n} text={n} />
                    ))}
                  </div>
                </li>
              </React.Fragment>
            );
          })}
        </ol>
      )}
      {entries.length > FIRST ? (
        <p className="crm-dsh-card__foot">
          <button type="button" className="crm-ld-more" onClick={() => setAll(!all)}>
            {all ? 'Show fewer' : `Show ${entries.length - FIRST} more`}
          </button>
        </p>
      ) : null}
    </section>
  );
};

export default CrmActivityFeed;
