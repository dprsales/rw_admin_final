import React from 'react';
import { Link } from 'react-router-dom';
import { leadListLink, type ListLink } from './crmListLink';

const fmt = (n: number) => n.toLocaleString('en-IN');

/** A number that opens the leads behind it. Zero has nothing to open. */
const CrmNum: React.FC<{ n: number; to: ListLink; label: string; className?: string }> = ({
  n,
  to,
  label,
  className = '',
}) =>
  n > 0 ? (
    <Link
      to={leadListLink(to)}
      className={`crm-ld-num ${className}`}
      aria-label={`${label}: ${fmt(n)}. Open these leads`}
    >
      {fmt(n)}
    </Link>
  ) : (
    <span className="crm-ld-num is-zero">0</span>
  );

export default CrmNum;
