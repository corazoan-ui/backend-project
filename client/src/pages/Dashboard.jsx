import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardService } from '../services/api';
import { StatusBadge, ConditionBadge, FlagBadges } from '../components/Badges';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Package,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [flaggedItems, setFlaggedItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [sumRes, flagRes] = await Promise.all([
        dashboardService.getSummary(),
        dashboardService.getFlagged(),
      ]);
      setSummary(sumRes.data.data);
      setFlaggedItems(flagRes.data.data);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="spinner-container">
        <div className="spinner"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
        <h3>Error loading dashboard</h3>
        <p>{error}</p>
        <button className="btn btn-secondary btn-sm" onClick={fetchDashboardData} style={{ marginTop: '1rem' }}>
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    );
  }

  const { equipment, issues } = summary;

  return (
    <div>
      <div className="card-header">
        <div>
          <h1 className="page-title">Equipment Operations Dashboard</h1>
          <p className="page-subtitle">Real-time status of gear inventory, active handovers, and return discrepancies</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-secondary btn-sm" onClick={fetchDashboardData}>
            <RefreshCw size={14} /> Refresh
          </button>
          <Link to="/issues/new" className="btn btn-primary btn-sm">
            + New Issue Handover
          </Link>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="metrics-grid">
        <div className="metric-card">
          <span className="metric-label">Total Inventory</span>
          <span className="metric-value">{equipment.total}</span>
        </div>
        <div className="metric-card" style={{ borderLeft: '4px solid var(--success)' }}>
          <span className="metric-label">Available</span>
          <span className="metric-value" style={{ color: 'var(--success)' }}>{equipment.available}</span>
        </div>
        <div className="metric-card" style={{ borderLeft: '4px solid var(--primary)' }}>
          <span className="metric-label">Issued Out</span>
          <span className="metric-value" style={{ color: 'var(--primary)' }}>{equipment.issued}</span>
        </div>
        <div className="metric-card" style={{ borderLeft: '4px solid var(--danger)' }}>
          <span className="metric-label">Missing Items</span>
          <span className="metric-value" style={{ color: 'var(--danger)' }}>{equipment.missing}</span>
        </div>
        <div className="metric-card" style={{ borderLeft: '4px solid var(--warning)' }}>
          <span className="metric-label">Under Repair</span>
          <span className="metric-value" style={{ color: 'var(--warning)' }}>{equipment.underRepair}</span>
        </div>
        <div className="metric-card">
          <span className="metric-label">Open Issues</span>
          <span className="metric-value">{issues.open}</span>
        </div>
        <div className="metric-card" style={{ borderLeft: '4px solid #b45309' }}>
          <span className="metric-label">Overdue Issues</span>
          <span className="metric-value" style={{ color: '#b45309' }}>{issues.overdue}</span>
        </div>
      </div>

      {/* Flagged Items Section */}
      <div className="card" style={{ borderColor: flaggedItems.length > 0 ? '#fca5a5' : 'var(--border-color)' }}>
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertTriangle color={flaggedItems.length > 0 ? '#dc2626' : '#64748b'} size={22} />
            <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>
              Flagged Items & Discrepancies ({flaggedItems.length})
            </h2>
          </div>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Missing, damaged, and overdue items requiring action
          </span>
        </div>

        {flaggedItems.length === 0 ? (
          <div className="empty-state">
            <CheckCircle2 size={40} color="var(--success)" />
            <p style={{ fontWeight: 600, color: 'var(--text-main)', marginTop: '0.5rem' }}>No Flagged Items</p>
            <p style={{ fontSize: '0.9rem' }}>All gear has been accounted for and returned in expected condition.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Equipment Item</th>
                  <th>Event & Borrower</th>
                  <th>Due Date</th>
                  <th>Handover Cond.</th>
                  <th>Return Cond.</th>
                  <th>Flags</th>
                  <th>Notes</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {flaggedItems.map((item, index) => (
                  <tr key={`${item.issueId}-${item.equipment?._id || index}`}>
                    <td>
                      <strong>{item.equipment?.name || 'Unknown Equipment'}</strong>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        Tag: {item.equipment?.assetTag || 'N/A'} • {item.equipment?.category}
                      </div>
                    </td>
                    <td>
                      <div><strong>{item.eventName}</strong></div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{item.borrowerName}</div>
                    </td>
                    <td>
                      {new Date(item.expectedReturnDate).toLocaleDateString()}
                    </td>
                    <td>
                      <ConditionBadge condition={item.conditionAtIssue} />
                    </td>
                    <td>
                      {item.returned ? (
                        <ConditionBadge condition={item.conditionAtReturn} />
                      ) : (
                        <span style={{ color: 'var(--danger)', fontWeight: 600 }}>Not Returned</span>
                      )}
                    </td>
                    <td>
                      <FlagBadges flags={item.flags} />
                    </td>
                    <td style={{ fontSize: '0.85rem', maxWidth: '200px' }}>
                      {item.returnNotes || '—'}
                    </td>
                    <td>
                      <Link to={`/issues/${item.issueId}`} className="btn btn-outline btn-sm">
                        View Issue <ArrowRight size={14} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quick Action Navigation Card */}
      <div className="card">
        <h3 style={{ fontSize: '1.1rem', marginBottom: '0.75rem' }}>Quick Actions</h3>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <Link to="/issues/new" className="btn btn-primary">
            + Issue Equipment Out
          </Link>
          <Link to="/issues" className="btn btn-secondary">
            View All Issues History
          </Link>
          <Link to="/equipment" className="btn btn-secondary">
            Manage Equipment Inventory
          </Link>
        </div>
      </div>
    </div>
  );
}
