import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import type { CrmLeadRow } from './crmLeadRows';
import { plannedTime } from './followUpTime';
import { fmt, plural } from './crmWork';

/** Who is planned for tomorrow: one quiet line under today's list, opened when they want to look ahead. */
const CrmTomorrow: React.FC<{ rows: CrmLeadRow[]; total: number }> = ({ rows, total }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="crm-tmrw">
      <button
        type="button"
        className="crm-tmrw__head"
        aria-expanded={open}
        aria-controls="tomorrow-list"
        onClick={() => setOpen((v) => !v)}
      >
        <span>
          <strong>Tomorrow</strong> {plural(total, 'person', 'people')} planned
        </span>
        <ExpandMoreRoundedIcon fontSize="small" aria-hidden="true" />
      </button>
      {open ? (
        <ul id="tomorrow-list" className="crm-tmrw__list">
          {rows.map((row) => (
            <li key={row.id}>
              <span className="crm-tmrw__time">{row.followUpAt ? plannedTime(row.followUpAt).time : ''}</span>
              <span className="crm-tmrw__who">
                <Link to={`/crm/leads/${row.id}`} className="crm-day-row__name">
                  {row.name}
                </Link>
                <span className="crm-tmrw__project">{row.project}</span>
              </span>
            </li>
          ))}
          {total > rows.length ? <li className="crm-tmrw__rest">and {fmt(total - rows.length)} more</li> : null}
        </ul>
      ) : null}
    </div>
  );
};

export default CrmTomorrow;
