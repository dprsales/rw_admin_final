import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import CallRoundedIcon from '@mui/icons-material/CallRounded';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import AttachFileRoundedIcon from '@mui/icons-material/AttachFileRounded';
import EditNoteRoundedIcon from '@mui/icons-material/EditNoteRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import PersonAddAlt1RoundedIcon from '@mui/icons-material/PersonAddAlt1Rounded';
import PersonOffRoundedIcon from '@mui/icons-material/PersonOffRounded';
import SyncAltRoundedIcon from '@mui/icons-material/SyncAltRounded';
import CallReceivedRoundedIcon from '@mui/icons-material/CallReceivedRounded';
import type { LeadershipDashboard } from '../api/services';
import { STAGE_LABEL } from '../Pages/Leads/Leads';
import { leadSourceLabel } from './crmLeadRows';
import { CALL_OUTCOMES } from './callStage';
import { fieldText } from './changeText';
import { changeLine } from './leadTimeline';
import { whatsappLabel } from './whatsappMessages';

type Item = LeadershipDashboard['activity'][number];
/** One line on screen. A note or detail saved with a stage move or call sits inside that line. */
type Entry = Item & { also: Item[] };

const ICON = {
  new: CallReceivedRoundedIcon,
  call: CallRoundedIcon,
  whatsapp: WhatsAppIcon,
  note: EditNoteRoundedIcon,
  stage: SyncAltRoundedIcon,
  owner: PersonAddAlt1RoundedIcon,
  unowned: PersonOffRoundedIcon,
  detail: TuneRoundedIcon,
  file: AttachFileRoundedIcon,
  note_edited: EditNoteRoundedIcon,
  note_deleted: DeleteOutlineRoundedIcon,
};
const VIEWS = [
  { key: 'all', label: 'All' },
  { key: 'team', label: 'Team updates' },
  { key: 'new', label: 'New leads' },
] as const;
const FIRST = 7;
const NEAR = 10 * 60_000;
/** What a note can sit under. */
const ACTION = ['call', 'whatsapp', 'stage', 'owner', 'unowned'];

function joinEntries(items: Item[]): Entry[] {
  const out: Entry[] = [];
  items.forEach((x) => {
    const last = out[out.length - 1];
    const same = last && last.kind !== 'new' && last.leadId === x.leadId && last.who === x.who && last.count === 1;
    // One save writes the action and the details it changed at the same moment.
    const saved = same && x.count === 1 && Math.abs(Date.parse(last.at) - Date.parse(x.at)) < 5000;
    if (saved && x.kind === 'detail' && ['call', 'stage', 'note'].includes(last.kind)) {
      last.also.push(x);
      return;
    }
    if (saved && last.kind === 'detail' && ['call', 'stage', 'note'].includes(x.kind)) {
      const { also, ...detail } = last;
      out[out.length - 1] = { ...x, at: last.at, also: [...also, detail] };
      return;
    }
    const joins =
      last &&
      last.kind !== 'new' &&
      x.kind !== 'new' &&
      last.count === 1 &&
      x.count === 1 &&
      last.leadId === x.leadId &&
      last.who === x.who &&
      Date.parse(last.at) - Date.parse(x.at) < NEAR &&
      ((last.kind === 'note' && ACTION.includes(x.kind)) || (x.kind === 'note' && ACTION.includes(last.kind))) &&
      !last.also.some((n) => n.kind === 'note');
    if (!joins) out.push({ ...x, also: [] });
    // The action leads the line; its note sits under it.
    else if (last.kind === 'note') {
      const { also, ...note } = last;
      out[out.length - 1] = { ...x, at: last.at, also: [note, ...also] };
    }
    else last.also.push(x);
  });
  return out;
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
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
const exactClock = (at: string) =>
  new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
function clock(at: string) {
  const mins = Math.max(0, Math.floor((Date.now() - Date.parse(at)) / 60e3));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  return exactClock(at);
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

/** The lines themselves. `exact` always shows the time, never "5 min ago". */
const Lines: React.FC<{ entries: Entry[]; names?: Map<string, string>; days: boolean; exact?: boolean }> = ({
  entries,
  names,
  days,
  exact,
}) => {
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
        return x.who ? <>{who} added {lead}</> : <>{lead} came in</>;
      case 'call':
        return <>{who} called {lead}</>;
      case 'whatsapp':
        return <>{who} sent a WhatsApp to {lead}</>;
      case 'stage':
        return <>{who} moved {lead}</>;
      case 'owner':
        return <>{who} assigned {lead}</>;
      case 'unowned':
        return <>{who} took the owner off {lead}</>;
      case 'detail':
        return x.changes?.length === 1 ? (
          <>{who} updated {lowerFirst(fieldText(x.changes[0].field))} on {lead}</>
        ) : (
          <>{who} updated {x.changes?.length} details on {lead}</>
        );
      case 'file':
        return <>{who} added a file to {lead}</>;
      case 'note_edited':
        return <>{who} edited a note on {lead}</>;
      case 'note_deleted':
        return <>{who} deleted a note on {lead}</>;
      default:
        return <>{who} wrote a note on {lead}</>;
    }
  };
  const tag = (x: Entry) => {
    if (x.kind === 'new') return names?.get(x.value) || 'Source not set';
    if (x.kind === 'call') return CALL_OUTCOMES.find((o) => o.value === x.value)?.label || '';
    if (x.kind === 'whatsapp') return whatsappLabel(x.value);
    if (x.kind === 'stage') return (STAGE_LABEL as Record<string, string>)[x.value] || x.value;
    return x.kind === 'owner' ? x.value : '';
  };

  return (
    <>
          {entries.map((x, i) => {
            const Icon = ICON[x.kind] || TuneRoundedIcon;
            const label = tag(x);
            const day = dayName(x.at);
            const notes = [x, ...x.also].map((n) => n.note).filter(Boolean);
            const details = [x, ...x.also].flatMap((n) => n.changes || []);
            return (
              <React.Fragment key={`${x.kind}-${x.leadId}-${x.at}`}>
                {days && (!i || dayName(entries[i - 1].at) !== day) ? (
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
                        {exact ? exactClock(x.at) : clock(x.at)}
                      </time>
                    </p>
                    {details.length ? (
                      <ul className="crm-act__details">
                        {details.map((c, n) => (
                          <li key={`${c.field}-${n}`}>{changeLine(c)}</li>
                        ))}
                      </ul>
                    ) : null}
                    {notes.map((n) => (
                      <Note key={n} text={n} />
                    ))}
                  </div>
                </li>
              </React.Fragment>
            );
          })}
    </>
  );
};

/** A plain list of activity lines, for a page that groups them itself. */
export const ActivityLines: React.FC<{ items: Item[]; days: boolean; exact?: boolean }> = ({ items, days, exact }) => (
  <ol className="crm-act__list crm-act__list--full">
    <Lines entries={joinEntries(items)} days={days} exact={exact} />
  </ol>
);

/** What happened last across the leads, whether it was done in the CRM or the admin. */
const CrmActivityFeed: React.FC<{ data?: LeadershipDashboard }> = ({ data }) => {
  const [view, setView] = useState<(typeof VIEWS)[number]['key']>('all');
  const [all, setAll] = useState(false);
  const names = new Map((data?.options.sources || []).map((x) => [x.key, leadSourceLabel(x)]));
  const entries = joinEntries(data?.activity || []).filter(
    (x) => view === 'all' || (x.kind === 'new') === (view === 'new'),
  );
  const shown = all ? entries : entries.slice(0, FIRST);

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
          <Lines entries={shown} names={names} days />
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
