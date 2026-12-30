import React, { useState } from 'react';
import type { PersonWork, WorkSlot as Slot } from '../api/services';
import CrmDayBars from './CrmDayBars';
import { dayWord, fmt, hourText, plural } from './crmWork';

const WORK_PARTS: { key: 'calls' | 'whatsapps' | 'notes' | 'stages' | 'other'; label: string; one: string; tone: string }[] = [
  { key: 'calls', label: 'Calls', one: 'call', tone: 'is-p0' },
  { key: 'whatsapps', label: 'WhatsApp', one: 'WhatsApp message', tone: 'is-wa' },
  { key: 'notes', label: 'Notes', one: 'note', tone: 'is-p1' },
  { key: 'stages', label: 'Stage moves', one: 'stage move', tone: 'is-p2' },
  { key: 'other', label: 'Other updates', one: 'other update', tone: 'is-p3' },
];
const TOP = 4;

/** Bars, one per day (per hour for a single day): how much they did, split by work or by project. */
const CrmPersonDays: React.FC<{
  work: Pick<PersonWork, 'chart' | 'hours' | 'projects'>;
  range: { key: string; words: string };
  picked?: string;
  /** Left out where there is no history list to open. */
  onPick?: (day: string) => void;
  title?: string;
}> = ({ work, range, picked = '', onPick, title = 'Day by day' }) => {
  const [by, setBy] = useState<'work' | 'project'>('work');
  const [over, setOver] = useState<string | null>(null);
  const { projects } = work;
  const totalOf = (s: Slot) => WORK_PARTS.reduce((sum, w) => sum + (s[w.key] || 0), 0);
  const own = work.chart.filter((s) => s.picked);
  const total = own.reduce((sum, s) => sum + totalOf(s), 0);
  // Today by the hour. A day with nothing yet shows the days before instead of an empty box.
  const hourly = range.key === 'today' && total > 0 && Boolean(work.hours);
  // Days before their first saved work are left out, so two busy days are not one thin bar in thirty.
  const firstAt = work.chart.findIndex(totalOf);
  const cutTo = firstAt < 0 ? 0 : Math.max(0, Math.min(firstAt, work.chart.length - 7));
  const chart = (hourly && work.hours) || work.chart.slice(cutTo);
  const nameOf = (s: Slot) => (hourly ? `${hourText(Number(s.key))} to ${hourText(Number(s.key) + 1)}` : dayWord(s.key));
  const tickOf = (s: Slot) =>
    hourly
      ? hourText(Number(s.key))
      : new Date(`${s.key}T12:00:00+05:30`).toLocaleDateString(
          'en-IN',
          chart.length <= 7 ? { weekday: 'short', timeZone: 'Asia/Kolkata' } : { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' },
        );

  const top = projects.slice(0, TOP).map((p) => p.name);
  const partsOf = (s: Slot) => {
    if (by === 'work') return WORK_PARTS.map((w) => ({ label: w.label, n: s[w.key] || 0, text: plural(s[w.key] || 0, w.one), tone: w.tone }));
    const rest = Object.entries(s.projects).reduce((sum, [name, n]) => (top.includes(name) ? sum : sum + n), 0);
    return [
      ...top.map((name, i) => ({ label: name, n: s.projects[name] || 0, text: `${name} ${fmt(s.projects[name] || 0)}`, tone: `is-p${i}` })),
      { label: 'Other projects', n: rest, text: `other projects ${fmt(rest)}`, tone: 'is-rest' },
    ];
  };
  const legend = (chart[0] ? partsOf(chart[0]) : [])
    .map((part, i) => ({ ...part, n: (total ? own : chart).reduce((sum, s) => sum + partsOf(s)[i].n, 0) }))
    .filter((x) => x.n);
  const busiest = (hourly ? chart : own).reduce<Slot | null>((a, s) => (!a || totalOf(s) > totalOf(a) ? s : a), null);
  const worked = own.filter(totalOf).length;
  const some = chart.some(totalOf);
  const on = chart.find((s) => s.key === (over || picked));

  return (
    <section className="crm-dsh-card crm-pd" aria-labelledby="person-chart">
      <header className="crm-dsh-card__head">
        <div>
          <h2 id="person-chart">{hourly ? 'Hour by hour' : title}</h2>
          <p aria-live="polite">
            {on ? (
              <>
                <strong>{nameOf(on)}:</strong>{' '}
                {totalOf(on)
                  ? partsOf(on)
                      .filter((x) => x.n)
                      .map((x) => x.text)
                      .join(', ')
                  : 'nothing saved'}
              </>
            ) : total && busiest ? (
              hourly ? (
                `${plural(total, 'update')} today. Busiest hour: ${nameOf(busiest)}, ${fmt(totalOf(busiest))}.`
              ) : (
`${cutTo ? `Worked on ${plural(worked, 'day')}, the first on ${dayWord(work.chart[firstAt].key)}` : `Worked on ${fmt(worked)} of ${plural(own.length, 'day')}`}. Busiest: ${dayWord(busiest.key)}, ${plural(totalOf(busiest), 'update')}.${own.length === 1 ? ' The faint days are there to compare.' : onPick ? ' Click a bar to see that day below.' : ''}`
              )
            ) : (
              `Nothing saved ${range.words}.${some ? ' Here are the days before.' : ''}`
            )}
          </p>
        </div>
        {some && onPick ? (
          <div className="crm-seg" role="group" aria-label="Split the bars by">
            {(['work', 'project'] as const).map((v) => (
              <button key={v} type="button" className={`crm-seg__btn${by === v ? ' is-on' : ''}`} aria-pressed={by === v} onClick={() => setBy(v)}>
                {v === 'work' ? 'By work' : 'By project'}
              </button>
            ))}
          </div>
        ) : null}
      </header>
      {some ? (
        <>
          <ul className="crm-pd__key">
            {legend.map((x) => (
              <li key={x.label}>
                <i className={x.tone} aria-hidden="true" />
                {x.label} <strong>{fmt(x.n)}</strong>
              </li>
            ))}
          </ul>
          <CrmDayBars
            picked={picked}
            onOver={setOver}
            bars={chart.map((s) => ({
              key: s.key,
              tick: tickOf(s),
              parts: partsOf(s),
              faint: !s.picked,
              say: `${nameOf(s)}: ${
                totalOf(s)
                  ? partsOf(s)
                      .filter((x) => x.n)
                      .map((x) => x.text)
                      .join(', ')
                  : 'nothing saved'
              }`,
              onClick: hourly || !s.picked || !onPick ? undefined : () => onPick(picked === s.key ? '' : s.key),
            }))}
          />
        </>
      ) : null}
    </section>
  );
};

export default CrmPersonDays;
