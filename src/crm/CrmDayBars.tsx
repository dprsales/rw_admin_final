import React from 'react';
import { Link } from 'react-router-dom';
import { fmt } from './crmWork';

export type DayBar = {
  key: string;
  /** Under the bar, when there is room. */
  tick: string;
  /** The whole bar in words, for screen readers. */
  say: string;
  parts: { label: string; n: number; tone: string }[];
  /** Outside the dates picked: shown to compare with, drawn faint. */
  faint?: boolean;
  to?: string;
  onClick?: () => void;
};

const roundTop = (max: number) => {
  if (max <= 4) return Math.max(2, max + (max % 2));
  const step = 10 ** Math.floor(Math.log10(max));
  const nice = step === 1 ? [6, 8, 10] : [1, 2, 3, 4, 5, 6, 8, 10];
  return (nice.find((x) => x * step >= max) || 10) * step;
};

/**
 * Top of the scale. One to three days far above the rest (an import, a campaign launch) do not set
 * it, or every other day would be a flat line; those bars are drawn cut, with their real number.
 */
export function barTop(values: number[]) {
  const v = values.filter(Boolean).sort((a, b) => b - a);
  let base = v[0] || 0;
  if (base > 10) {
    for (let k = 1; k <= 3 && v.length - k >= 3; k += 1) if (v[k - 1] >= 3 * v[k]) base = v[k];
  }
  return roundTop(base);
}

/** Stacked bars for counts per day or per hour. Used by the dashboard and the person page. */
const CrmDayBars: React.FC<{
  bars: DayBar[];
  picked?: string;
  onOver: (key: string | null) => void;
}> = ({ bars, picked = '', onOver }) => {
  const sum = (b: DayBar) => b.parts.reduce((n, p) => n + p.n, 0);
  const top = barTop(bars.map(sum));
  const anyCut = bars.some((b) => sum(b) > top);
  const every = Math.ceil(bars.length / 7);
  // With room to spare, each bar carries its own number.
  const numbered = bars.length <= 14;
  return (
    <div className={`crm-bars${anyCut || numbered ? ' has-cut' : ''}`} onMouseLeave={() => onOver(null)}>
      <div className="crm-bars__grid" aria-hidden="true">
        <span>{fmt(top)}</span>
        <span>{fmt(top / 2)}</span>
        <span>0</span>
      </div>
      <ol className={bars.length > 45 ? 'is-dense' : numbered ? 'is-wide' : undefined}>
        {bars.map((b, i) => {
          const n = sum(b);
          const cut = n > top;
          const props = {
            className: [
              'crm-bars__bar',
              picked === b.key ? 'is-on' : '',
              b.faint || (picked && picked !== b.key) ? 'is-faint' : '',
            ].join(' '),
            onMouseEnter: () => onOver(b.key),
            'aria-label': b.say,
          };
          const focus = { onFocus: () => onOver(b.key), onBlur: () => onOver(null) };
          const fill = (
            <>
              {cut || (numbered && n) ? (
                <b aria-hidden="true" style={cut ? undefined : { bottom: `calc(${(n / top) * 100}% + 4px)` }}>
                  {fmt(n)}
                </b>
              ) : null}
              <span className={cut ? 'is-cut' : n ? undefined : 'is-none'} style={{ height: cut ? '100%' : `${(n / top) * 100}%` }}>
                {b.parts.map((p) => (p.n ? <i key={p.label} className={p.tone} style={{ flexGrow: p.n }} /> : null))}
              </span>
            </>
          );
          return (
            <li key={b.key}>
              {n && b.to ? (
                <Link to={b.to} {...props} {...focus}>
                  {fill}
                </Link>
              ) : n && b.onClick ? (
                <button type="button" aria-pressed={picked === b.key} onClick={b.onClick} {...props} {...focus}>
                  {fill}
                </button>
              ) : (
                <span role="img" {...props}>
                  {fill}
                </span>
              )}
              <em aria-hidden="true">{(bars.length - 1 - i) % every ? '' : b.tick}</em>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

export default CrmDayBars;
