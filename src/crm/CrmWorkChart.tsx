import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Cell, Pie, PieChart } from 'recharts';
import type { LeadWork } from '../api/services';
import { leadListLink, type ListLink } from './crmListLink';
import { fmt, plural, WORK } from './crmWork';

const COLOUR: Record<keyof LeadWork, string> = {
  fresh: '#5b8def',
  noDate: '#c98d2e',
  dated: '#2fa58a',
  refused: '#6b7280',
};
const SIZE = 176;

/**
 * Where someone's open leads stand: a ring for the split, and each group beside it in words. The
 * same panel is on a person's page and on their own My Day.
 */
const CrmWorkChart: React.FC<{
  title: string;
  say: string;
  work: LeadWork;
  base: ListLink;
  who?: string;
}> = ({ title, say, work, base, who }) => {
  const [over, setOver] = useState<keyof LeadWork | ''>('');
  const total = WORK.reduce((sum, w) => sum + work[w.key], 0);
  const parts = WORK.filter((w) => work[w.key]).map((w) => ({ ...w, n: work[w.key] }));
  const share = (n: number) => {
    const pct = Math.round((n / total) * 100);
    return pct ? `${pct}%` : 'under 1%';
  };
  const on = parts.find((x) => x.key === over);
  return (
    <section className="crm-dsh-card crm-now" aria-labelledby="work-now">
      {total ? (
        <div className="crm-now__ring" aria-hidden="true">
          <PieChart width={SIZE} height={SIZE} accessibilityLayer={false}>
            <Pie
              data={parts}
              dataKey="n"
              nameKey="label"
              innerRadius={60}
              outerRadius={84}
              startAngle={90}
              endAngle={-270}
              paddingAngle={parts.length > 1 ? 2 : 0}
              minAngle={parts.length > 1 ? 4 : 0}
              cornerRadius={3}
              stroke="none"
              isAnimationActive={false}
              onMouseEnter={(_, i) => setOver(parts[i]?.key || '')}
              onMouseLeave={() => setOver('')}
            >
              {parts.map((x) => (
                <Cell key={x.key} fill={COLOUR[x.key]} fillOpacity={over && over !== x.key ? 0.35 : 1} />
              ))}
            </Pie>
          </PieChart>
          <p>
            <strong>{fmt(on ? on.n : total)}</strong>
            <span>{on ? share(on.n) : total === 1 ? 'open lead' : 'open leads'}</span>
          </p>
        </div>
      ) : null}
      <div className="crm-now__text">
        <h2 id="work-now">{title}</h2>
        <p className="crm-person__say">{say}</p>
      </div>
      {total ? (
        <ul>
          {parts.map((x) => (
            <li key={x.key}>
              <Link
                to={leadListLink({ ...base, work: x.key })}
                className={over === x.key ? 'is-on' : undefined}
                aria-label={`${who ? `${who}, ` : ''}${x.label}: ${plural(x.n, 'lead')}, ${share(x.n)}. ${x.means}. Open these leads`}
                onMouseEnter={() => setOver(x.key)}
                onMouseLeave={() => setOver('')}
                onFocus={() => setOver(x.key)}
                onBlur={() => setOver('')}
              >
                <i style={{ background: COLOUR[x.key] }} aria-hidden="true" />
                <span>
                  <b>{x.label}</b>
                  <small>{x.means}</small>
                </span>
                <strong>{fmt(x.n)}</strong>
                <em>{share(x.n)}</em>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
};

export default CrmWorkChart;
