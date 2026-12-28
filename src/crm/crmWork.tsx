import React from 'react';
import { Link } from 'react-router-dom';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import Tooltip from '@mui/material/Tooltip';
import type { LeadWork } from '../api/services';
import CrmNum from './CrmNum';
import { crmAccessMap } from './crmAccess';
import { leadListLink, type ListLink } from './crmListLink';

/** What an open lead needs next. Every open lead is in exactly one group. */
export const WORK: { key: keyof LeadWork; label: string; means: string }[] = [
  { key: 'fresh', label: 'Not called yet', means: 'No call to them is saved yet' },
  { key: 'noDate', label: 'Needs a next date', means: 'Contacted, but no date is set to try again' },
  { key: 'dated', label: 'Next date set', means: 'The next follow-up is planned' },
  { key: 'refused', label: 'Not interested or dead', means: 'Said no, wrong number, or marked dead' },
];

export const fmt = (n: number) => n.toLocaleString('en-IN');
export const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '?';
}

const IST = 'Asia/Kolkata';
export const clockText = (at: string) =>
  new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: IST });
/** 9 to "9 am", 13 to "1 pm". */
export const hourText = (h: number) => `${h % 12 || 12} ${h % 24 < 12 ? 'am' : 'pm'}`;
export const dayKey = (at: string | number) => new Date(at).toLocaleDateString('en-CA', { timeZone: IST });
export function dayWord(ymd: string) {
  if (ymd === dayKey(Date.now())) return 'Today';
  if (ymd === dayKey(Date.now() - 864e5)) return 'Yesterday';
  return new Date(`${ymd}T12:00:00+05:30`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: IST,
  });
}

/** A name that opens that person's page, for anyone who has the Team screen. */
export const PersonLink: React.FC<{ id: string; name: string; className?: string }> = ({
  id,
  name,
  className = 'crm-ld-name',
}) =>
  crmAccessMap().team.read ? (
    <Link to={`/crm/team/${id}`} className={className} title={`Open ${name}'s work`}>
      {name}
    </Link>
  ) : (
    <span className={`${className} is-plain`}>{name}</span>
  );

/** "Hot", "Hot and Warm", "Hot, Warm and Cold". */
export const listText = (words: string[], last = 'and') =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} ${last} ${words[words.length - 1]}`;

export type Fact = {
  label: string;
  /** Undefined while loading. */
  n?: number;
  /** Plain words for what the number counts, behind the info button. */
  info: string;
  /** Line under a number above zero. A comparison, when given, is shown instead. */
  about?: string;
  change?: { text: string; tone: string };
  /** Line under a zero: what it tells you. */
  zero: string;
  /** Zero is the good result here (nothing overdue): green with a tick. */
  zeroIsGood?: boolean;
  tone?: 'alert' | 'gold';
  to?: ListLink;
};

/** Number cards. A zero is as readable as any number and says why it is zero. */
export const FactCards: React.FC<{ facts: Fact[]; label: string }> = ({ facts, label }) => (
  <section className={`crm-dsh__tiles${facts.length === 7 ? ' crm-dsh__tiles--7' : ''}`} aria-label={label}>
    {facts.map((f) => {
      const good = f.n === 0 && f.zeroIsGood;
      return (
        <div
          key={f.label}
          className={[
            'crm-dsh-tile crm-ld-tile',
            f.n && f.to ? 'is-live' : '',
            f.n && f.tone ? `crm-dsh-tile--${f.tone}` : '',
            good ? 'is-good' : '',
          ].join(' ')}
        >
          <div className="crm-ld-tile__top">
            <span className="crm-dsh-tile__label">{f.label}</span>
            <Tooltip title={f.info} arrow enterTouchDelay={0} leaveTouchDelay={6000}>
              <button type="button" className="crm-ld-info" aria-label={`What ${f.label} means: ${f.info}`}>
                <InfoOutlinedIcon fontSize="inherit" />
              </button>
            </Tooltip>
          </div>
          {f.n === undefined ? (
            <span className="crm-skel crm-dsh-tile__skel" aria-label="Loading" />
          ) : (
            <span className="crm-dsh-tile__value">
              {f.to ? (
                <CrmNum n={f.n} to={f.to} label={f.label} />
              ) : (
                <span className={`crm-ld-num is-plain${f.n ? '' : ' is-zero'}`}>{fmt(f.n)}</span>
              )}
            </span>
          )}
          <span className={`crm-dsh-tile__hint${f.n && f.change ? ` crm-ld-change is-${f.change.tone}` : ''}`}>
            {good ? <CheckCircleRoundedIcon fontSize="inherit" aria-hidden="true" /> : null}
            {f.n === undefined ? ' ' : f.n ? f.change?.text || f.about : f.zero}
          </span>
        </div>
      );
    })}
  </section>
);
