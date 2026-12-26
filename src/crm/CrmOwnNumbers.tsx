import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Cookies from 'js-cookie';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import {
  isCrmRole,
  stubCrmRoleFromUserType,
  type CrmRole,
  isLeadershipUserType,
} from './crmRoles';
import { STAGE_OPTIONS, STAGE_LABEL } from '../Pages/Leads/Leads';
import { getDeskSummary, type DeskSummary } from '../api/services';
import { leadSourceLabel } from './crmLeadRows';

function currentCrmRole(): CrmRole {
  if (isLeadershipUserType(Cookies.get('user_type'))) return 'crm_admin';
  const stored = Cookies.get('crm_role');
  if (isCrmRole(stored)) return stored;
  return stubCrmRoleFromUserType(Cookies.get('user_type'));
}

const TEMPS = [
  { key: 'hot', label: 'Hot', tone: 'hot' },
  { key: 'warm', label: 'Warm', tone: 'warm' },
  { key: 'cold', label: 'Cold', tone: 'cold' },
  { key: 'dead', label: 'Dead', tone: 'dead' },
] as const;

const fmt = (n: number) => n.toLocaleString('en-IN');
const dayLabel = (ymd: string) =>
  new Date(`${ymd}T00:00:00+05:30`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  });

/** "12 more than the week before", "Same as the week before", or nothing when there is no history. */
function weekCompare(
  thisWeek: number,
  lastWeek: number,
): { text: string; tone: 'up' | 'down' | 'flat' } | null {
  if (thisWeek === 0 && lastWeek === 0) return null;
  const diff = thisWeek - lastWeek;
  if (diff === 0) return { text: 'Same as the 7 days before', tone: 'flat' };
  return {
    text: `${fmt(Math.abs(diff))} ${diff > 0 ? 'more' : 'fewer'} than the 7 days before (${fmt(lastWeek)})`,
    tone: diff > 0 ? 'up' : 'down',
  };
}
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

function scopeLine(role: CrmRole): string {
  if (role === 'sales_manager') return 'Your team: you and the people who report to you.';
  if (role === 'crm_admin' || role === 'sales_team_lead')
    return 'The whole sales desk, on the projects you are given.';
  return 'Your leads.';
}

type Tile = {
  key: string;
  label: string;
  value?: number;
  hint: string;
  to: string;
  tone?: 'alert' | 'gold';
};

/**
 * Dashboard for a salesperson who has the screen ticked: their own leads only. Managers and
 * leadership get CrmDashboard. Every number is counted on the server over every lead this person can
 * open (same rule as the lead list), and every number opens the list behind it.
 */
const CrmOwnNumbers: React.FC = () => {
  const crmRole = currentCrmRole();
  const name = (Cookies.get('user_name') || 'Team').trim();
  const [summary, setSummary] = useState<DeskSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSummary(await getDeskSummary());
      setUpdatedAt(new Date());
    } catch {
      setError('Could not load the numbers. Check your connection, then refresh.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stages = summary?.stages || {};
  const temps = summary?.temps || {};
  const total = summary?.total || 0;

  const working = useMemo(
    () =>
      STAGE_OPTIONS.filter((s) => s.value !== 'lost' && s.value !== 'nurture').map((s) => ({
        key: s.value,
        label: STAGE_LABEL[s.value] || s.label,
        count: stages[s.value] || 0,
      })),
    [stages],
  );
  const workingTotal = working.reduce((sum, s) => sum + s.count, 0);
  const workingShown = working.filter((s) => s.count > 0);
  const workingZero = working.filter((s) => s.count === 0);

  const daily = summary?.daily || [];
  const dailyMax = Math.max(1, ...daily.map((d) => d.n));
  const last30 = daily.reduce((sum, d) => sum + d.n, 0);
  const thisWeek = daily.slice(-7).reduce((sum, d) => sum + d.n, 0);
  const lastWeek = daily.slice(-14, -7).reduce((sum, d) => sum + d.n, 0);
  const compare = weekCompare(thisWeek, lastWeek);

  const sources = useMemo(() => {
    const merged = new Map<string, number>();
    (summary?.sources || []).forEach((x) => {
      const label = leadSourceLabel(x);
      merged.set(label, (merged.get(label) || 0) + x.n);
    });
    const ranked = [...merged.entries()]
      .map(([label, n]) => ({ label, n }))
      .sort((a, b) => b.n - a.n);
    if (ranked.length <= 7) return ranked;
    const rest = ranked.slice(6).reduce((sum, x) => sum + x.n, 0);
    return [...ranked.slice(0, 6), { label: 'All other sources', n: rest }];
  }, [summary]);
  const sourceMax = Math.max(1, ...sources.map((x) => x.n));
  const stageMax = Math.max(1, ...working.map((s) => s.count));
  const tempTotal = TEMPS.reduce((sum, t) => sum + (temps[t.key] || 0), 0);
  const projects = (summary?.projects || []).slice(0, 8);
  const projectMax = Math.max(1, ...projects.map((p) => p.open));

  const tiles: Tile[] = [
    {
      key: 'all',
      label: 'All leads',
      value: summary?.total,
      hint: 'You can open',
      to: '/crm/leads',
    },
    {
      key: 'overdue',
      label: 'Overdue',
      value: summary?.overdue,
      hint: 'Follow-up date passed',
      to: '/crm/leads?f=overdue',
      tone: 'alert',
    },
    {
      key: 'today',
      label: 'Due today',
      value: summary?.today,
      hint: 'Follow-ups for today',
      to: '/crm/leads?f=today',
    },
    {
      key: 'hot',
      label: 'Hot',
      value: summary?.hot,
      hint: 'Ready to move',
      to: '/crm/leads?f=hot&open=1',
    },
    {
      key: 'visits',
      label: 'Site visits',
      value: summary?.visits,
      hint: 'Scheduled or done',
      to: '/crm/leads?s=site_visit_planned,site_visit_done',
    },
    {
      key: 'booked',
      label: 'Token or booked',
      value: summary?.booked,
      hint: 'Closing or won',
      to: '/crm/leads?s=booking_token,won_booked',
      tone: 'gold',
    },
  ];

  return (
    <div className="crm-page crm-page--wide crm-dsh">
      <header className="crm-dsh__head">
        <div className="crm-dsh__intro">
          <h1 className="crm-title">Sales overview</h1>
          <p className="crm-sub">
            Hi {name}. {scopeLine(crmRole)}
          </p>
        </div>
        <div className="crm-dsh__tools">
          <span className="crm-dsh__updated" aria-live="polite">
            {loading
              ? 'Updating…'
              : updatedAt
                ? `Updated ${updatedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`
                : ''}
          </span>
          <button
            type="button"
            className="crm-dsh__icon-btn"
            onClick={load}
            disabled={loading}
            aria-label="Refresh numbers"
            title="Refresh"
          >
            <RefreshRoundedIcon fontSize="small" />
          </button>
          <Link to="/crm/leads" className="crm-btn">
            Open leads
          </Link>
        </div>
      </header>

      {error ? (
        <p className="crm-banner crm-banner--warn" role="alert">
          {error}
        </p>
      ) : null}

      <section className="crm-dsh__tiles" aria-label="Headline numbers">
        {tiles.map((tile) => (
          <Link
            key={tile.key}
            to={tile.to}
            className={`crm-dsh-tile${tile.tone ? ` crm-dsh-tile--${tile.tone}` : ''}`}
          >
            <span className="crm-dsh-tile__label">{tile.label}</span>
            {loading ? (
              <span className="crm-skel crm-dsh-tile__skel" aria-label="Loading" />
            ) : (
              <span className="crm-dsh-tile__value">{fmt(tile.value || 0)}</span>
            )}
            <span className="crm-dsh-tile__hint">{tile.hint}</span>
          </Link>
        ))}
      </section>

      <div className="crm-dsh__grid">
        <section className="crm-dsh-card" aria-labelledby="dsh-trend">
          <header className="crm-dsh-card__head">
            <div>
              <h2 id="dsh-trend">New leads, last 30 days</h2>
              <p>By the day each lead came in (India time)</p>
            </div>
          </header>
          {loading ? (
            <div className="crm-skel crm-dsh-card__skel" aria-label="Loading" />
          ) : (
            <>
              <div className="crm-dsh-trend__sum">
                <span className="crm-dsh-trend__big">{fmt(thisWeek)}</span>
                <span className="crm-dsh-trend__unit">in the last 7 days</span>
                {compare ? (
                  <span className={`crm-dsh-trend__cmp is-${compare.tone}`}>{compare.text}</span>
                ) : null}
              </div>
              <div
                className="crm-dsh-trend"
                role="img"
                aria-label={`New leads per day for the last 30 days, ${fmt(last30)} in total. Last 7 days ${fmt(thisWeek)}, the 7 days before ${fmt(lastWeek)}.`}
              >
                <div className="crm-dsh-trend__grid" aria-hidden="true">
                  <span data-v={fmt(dailyMax)} />
                  <span data-v={fmt(Math.round(dailyMax / 2))} />
                  <span data-v="0" />
                </div>
                <div className="crm-dsh-trend__bars">
                  {daily.map((d, i) => (
                    <span
                      key={d.day}
                      className={`crm-dsh-trend__bar${i === daily.length - 1 ? ' is-today' : ''}${d.n === 0 ? ' is-zero' : ''}`}
                      style={{ height: `${(d.n / dailyMax) * 100}%` }}
                      title={`${dayLabel(d.day)}: ${d.n} ${d.n === 1 ? 'lead' : 'leads'}`}
                    >
                      <em>
                        {dayLabel(d.day)} · {fmt(d.n)}
                      </em>
                    </span>
                  ))}
                </div>
              </div>
              <div className="crm-dsh-trend__axis" aria-hidden="true">
                <span>{daily[0] ? dayLabel(daily[0].day) : ''}</span>
                <span>{daily[15] ? dayLabel(daily[15].day) : ''}</span>
                <span>Today</span>
              </div>
              <p className="crm-dsh-card__foot">{fmt(last30)} new leads in 30 days</p>
            </>
          )}
        </section>

        <section className="crm-dsh-card" aria-labelledby="dsh-sources">
          <header className="crm-dsh-card__head">
            <div>
              <h2 id="dsh-sources">Where leads come from</h2>
              <p>All {fmt(total)} leads by source</p>
            </div>
          </header>
          {loading ? (
            <div className="crm-skel crm-dsh-card__skel" aria-label="Loading" />
          ) : sources.length === 0 ? (
            <p className="crm-dsh-empty">No leads yet.</p>
          ) : (
            <ol className="crm-dsh-bars crm-dsh-bars--source">
              {sources.map((x) => (
                <li key={x.label} className={x.label === 'Not set' ? 'is-zero' : undefined}>
                  <span className="crm-dsh-bars__label" title={x.label}>
                    {x.label}
                  </span>
                  <span className="crm-dsh-bars__track" aria-hidden="true">
                    <span
                      className="crm-dsh-bars__fill crm-dsh-bars__fill--alt"
                      style={{ width: `${(x.n / sourceMax) * 100}%` }}
                    />
                  </span>
                  <span className="crm-dsh-bars__value">
                    {fmt(x.n)}
                    <em>{pct(x.n, total)}%</em>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="crm-dsh-card crm-dsh-card--stages" aria-labelledby="dsh-stages">
          <header className="crm-dsh-card__head">
            <div>
              <h2 id="dsh-stages">Where leads stand</h2>
              <p>Working leads by stage, right now</p>
            </div>
            <Link to="/crm/pipeline" className="crm-dsh-card__link">
              Pipeline <ChevronRightRoundedIcon fontSize="inherit" />
            </Link>
          </header>
          {loading ? (
            <div className="crm-skel crm-dsh-card__skel" aria-label="Loading" />
          ) : (
            <>
              {workingShown.length === 0 ? (
                <p className="crm-dsh-empty">No working leads right now.</p>
              ) : null}
              <ol className="crm-dsh-bars">
                {workingShown.map((s) => (
                  <li key={s.key}>
                    <span className="crm-dsh-bars__label">{s.label}</span>
                    <span className="crm-dsh-bars__track" aria-hidden="true">
                      <span
                        className="crm-dsh-bars__fill"
                        style={{ width: `${(s.count / stageMax) * 100}%` }}
                      />
                    </span>
                    <span className="crm-dsh-bars__value">
                      {fmt(s.count)}
                      <em>{pct(s.count, workingTotal)}%</em>
                    </span>
                  </li>
                ))}
              </ol>
              {workingZero.length ? (
                <p className="crm-dsh-zero">
                  <span>No leads yet at</span> {workingZero.map((s) => s.label).join(' · ')}
                </p>
              ) : null}
              <p className="crm-dsh-card__foot">
                Not in the count above: Lost {fmt(stages.lost || 0)} · Contact later{' '}
                {fmt(stages.nurture || 0)}
              </p>
            </>
          )}
        </section>

        <section className="crm-dsh-card" aria-labelledby="dsh-temps">
          <header className="crm-dsh-card__head">
            <div>
              <h2 id="dsh-temps">Lead temperature</h2>
              <p>How warm all {fmt(total)} leads are</p>
            </div>
          </header>
          {loading ? (
            <div className="crm-skel crm-dsh-card__skel" aria-label="Loading" />
          ) : (
            <>
              <div
                className="crm-dsh-stack"
                role="img"
                aria-label={TEMPS.map((t) => `${t.label} ${temps[t.key] || 0}`).join(', ')}
              >
                {TEMPS.map((t) =>
                  temps[t.key] ? (
                    <span
                      key={t.key}
                      className={`crm-dsh-stack__seg crm-dsh-tone--${t.tone}`}
                      style={{ flexGrow: temps[t.key] }}
                    />
                  ) : null,
                )}
                {tempTotal === 0 ? (
                  <span
                    className="crm-dsh-stack__seg crm-dsh-tone--empty"
                    style={{ flexGrow: 1 }}
                  />
                ) : null}
              </div>
              <ul className="crm-dsh-legend">
                {TEMPS.map((t) => (
                  <li key={t.key}>
                    <Link to={t.key === 'dead' ? '/crm/leads?f=dead' : `/crm/leads?f=${t.key}`}>
                      <span
                        className={`crm-dsh-legend__dot crm-dsh-tone--${t.tone}`}
                        aria-hidden="true"
                      />
                      <span className="crm-dsh-legend__name">{t.label}</span>
                      <span className="crm-dsh-legend__value">{fmt(temps[t.key] || 0)}</span>
                      <span className="crm-dsh-legend__pct">
                        {pct(temps[t.key] || 0, tempTotal)}%
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {total - tempTotal > 0 ? (
                <p className="crm-dsh-card__foot">No temperature set: {fmt(total - tempTotal)}</p>
              ) : null}
            </>
          )}
        </section>

        <section className="crm-dsh-card crm-dsh-card--wide" aria-labelledby="dsh-projects">
          <header className="crm-dsh-card__head">
            <div>
              <h2 id="dsh-projects">Projects</h2>
              <p>Open leads by project (not Won or Lost), top 8</p>
            </div>
            <Link to="/crm/projects" className="crm-dsh-card__link">
              All projects <ChevronRightRoundedIcon fontSize="inherit" />
            </Link>
          </header>
          {loading ? (
            <div className="crm-skel crm-dsh-card__skel" aria-label="Loading" />
          ) : projects.length === 0 ? (
            <p className="crm-dsh-empty">
              No open leads yet. When leads come in, projects show here.
            </p>
          ) : (
            <div className="crm-dsh-table-wrap">
              <table className="crm-dsh-table">
                <thead>
                  <tr>
                    <th scope="col">Project</th>
                    <th scope="col" className="crm-dsh-table__bar-col">
                      <span className="crm-sr">Share</span>
                    </th>
                    <th scope="col">Open</th>
                    <th scope="col">Hot</th>
                    <th scope="col">Overdue</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map((p) => (
                    <tr key={p.projectId || 'none'}>
                      <th scope="row" className={p.projectId ? undefined : 'is-muted'}>
                        {p.name}
                      </th>
                      <td className="crm-dsh-table__bar-col">
                        <span className="crm-dsh-bars__track" aria-hidden="true">
                          <span
                            className="crm-dsh-bars__fill"
                            style={{ width: `${(p.open / projectMax) * 100}%` }}
                          />
                        </span>
                      </td>
                      <td>{fmt(p.open)}</td>
                      <td className={p.hot ? 'is-hot' : 'is-zero'}>{fmt(p.hot)}</td>
                      <td className={p.overdue ? 'is-alert' : 'is-zero'}>{fmt(p.overdue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default CrmOwnNumbers;
