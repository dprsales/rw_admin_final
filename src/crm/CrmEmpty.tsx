import React from 'react';
import { Link } from 'react-router-dom';

type Props = {
  title: string;
  hint: string;
  actionTo?: string;
  actionLabel?: string;
  className?: string;
};

/** Day 22: empty list with a clear next step (not blank muted silence). */
const CrmEmpty: React.FC<Props> = ({
  title,
  hint,
  actionTo,
  actionLabel,
  className = '',
}) => (
  <div className={`crm-empty ${className}`.trim()}>
    <strong className="crm-empty__title">{title}</strong>
    <p className="crm-empty__hint">{hint}</p>
    {actionTo && actionLabel ? (
      <Link to={actionTo} className="crm-btn crm-btn--soft crm-empty__cta">
        {actionLabel}
      </Link>
    ) : null}
  </div>
);

export default CrmEmpty;
