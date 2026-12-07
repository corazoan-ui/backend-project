import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { issueService } from '../services/api';
import { StatusBadge } from '../components/Badges';
import { useToast } from '../components/ToastContext';
import { Search, Plus, ArrowRight, Calendar, User } from 'lucide-react';

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'open', label: 'Open' },
  { value: 'partially_returned', label: 'Partially Returned' },
  { value: 'closed', label: 'Closed' },
  { value: 'closed_with_issues', label: 'Closed with Issues' },
];

export default function IssuesList() {
  const { showToast } = useToast();
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [eventNameFilter, setEventNameFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ pages: 1, total: 0 });

  const fetchIssues = async () => {
    try {
      setLoading(true);
      const res = await issueService.getAll({
        status: statusFilter || undefined,
        eventName: eventNameFilter || undefined,
        page,
        limit: 15,
      });
      setIssues(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      showToast(err.response?.data?.message || 'Error loading issues', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchIssues();
    }, 250);
    return () => clearTimeout(timer);
  }, [statusFilter, eventNameFilter, page]);

  return (
    <div>
      <div className="card-header">
        <div>
          <h1 className="page-title">Issue & Handover History</h1>
          <p className="page-subtitle">Track all past and active equipment checkouts across college events</p>
        </div>
        <Link to="/issues/new" className="btn btn-primary">
          <Plus size={18} /> New Issue Handover
        </Link>
      </div>

      {/* Filter Bar */}
      <div className="card" style={{ padding: '1rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
          <div style={{ position: 'relative' }}>
            <input
              type="text"
              className="form-control"
              placeholder="Search event name..."
              value={eventNameFilter}
              onChange={(e) => {
                setEventNameFilter(e.target.value);
                setPage(1);
              }}
              style={{ paddingLeft: '2.2rem' }}
            />
            <Search size={16} style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          </div>

          <div>
            <select
              className="form-control"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Issues Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div className="spinner-container">
            <div className="spinner"></div>
          </div>
        ) : issues.length === 0 ? (
          <div className="empty-state">
            <p>No issues found matching the criteria.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Event Name</th>
                  <th>Borrower</th>
                  <th>Issued By</th>
                  <th>Checkout Date</th>
                  <th>Expected Return</th>
                  <th>Items Count</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {issues.map((issue) => {
                  const isOverdue =
                    issue.status !== 'closed' &&
                    issue.status !== 'closed_with_issues' &&
                    new Date(issue.expectedReturnDate) < new Date();

                  const returnedCount = issue.items.filter((i) => i.returned).length;

                  return (
                    <tr key={issue._id}>
                      <td>
                        <strong>{issue.eventName}</strong>
                      </td>
                      <td>
                        <div>{issue.borrowerName}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{issue.borrowerContact}</div>
                      </td>
                      <td>{issue.issuedBy}</td>
                      <td>{new Date(issue.issueDate).toLocaleDateString()}</td>
                      <td>
                        <span style={{ color: isOverdue ? 'var(--danger)' : 'inherit', fontWeight: isOverdue ? 700 : 400 }}>
                          {new Date(issue.expectedReturnDate).toLocaleDateString()}
                          {isOverdue && ' (OVERDUE)'}
                        </span>
                      </td>
                      <td>
                        {returnedCount} / {issue.items.length} returned
                      </td>
                      <td>
                        <StatusBadge status={issue.status} />
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <Link to={`/issues/${issue._id}`} className="btn btn-outline btn-sm">
                          Return / Details <ArrowRight size={14} />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', padding: '1rem', borderTop: '1px solid var(--border-color)' }}>
            <button
              className="btn btn-outline btn-sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </button>
            <span style={{ display: 'flex', alignItems: 'center', fontSize: '0.85rem' }}>
              Page {page} of {pagination.pages}
            </span>
            <button
              className="btn btn-outline btn-sm"
              disabled={page >= pagination.pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
