import React from 'react';

export function StatusBadge({ status }) {
  if (!status) return null;
  const labels = {
    available: 'Available',
    issued: 'Issued',
    missing: 'Missing',
    under_repair: 'Under Repair',
    open: 'Open',
    partially_returned: 'Partially Returned',
    closed: 'Closed',
    closed_with_issues: 'Closed w/ Issues',
  };

  return (
    <span className={`badge badge-${status}`}>
      {labels[status] || status}
    </span>
  );
}

export function ConditionBadge({ condition }) {
  if (!condition) return <span style={{ color: '#94a3b8' }}>—</span>;
  return (
    <span className={`condition-pill cond-${condition}`}>
      {condition}
    </span>
  );
}

export function FlagBadges({ flags = [] }) {
  if (!flags || flags.length === 0) return <span style={{ color: '#94a3b8' }}>None</span>;
  return (
    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
      {flags.map((flag) => (
        <span key={flag} className={`badge badge-flag-${flag}`}>
          ⚠️ {flag.toUpperCase()}
        </span>
      ))}
    </div>
  );
}
