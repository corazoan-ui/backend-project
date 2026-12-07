import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { issueService } from '../services/api';
import { StatusBadge, ConditionBadge, FlagBadges } from '../components/Badges';
import { useToast } from '../components/ToastContext';
import {
  ArrowLeft,
  CheckCircle,
  AlertCircle,
  Clock,
  CheckSquare,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';

const CONDITIONS = ['new', 'good', 'fair', 'poor', 'damaged'];

export default function IssueDetail() {
  const { id } = useParams();
  const { showToast } = useToast();

  const [issue, setIssue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Return Processing State
  // Map of equipmentId -> { returned: bool, conditionAtReturn: string, returnNotes: string, selectedForReturn: bool }
  const [returnDrafts, setReturnDrafts] = useState({});
  const [submittingReturn, setSubmittingReturn] = useState(false);

  const fetchIssue = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await issueService.getById(id);
      const data = res.data.data;
      setIssue(data);

      // Initialize drafts for unreturned items
      const initialDrafts = {};
      data.items.forEach((item) => {
        if (!item.returned) {
          initialDrafts[item.equipment._id] = {
            selectedForReturn: true,
            returned: true, // default to returned = true, user can toggle to missing
            conditionAtReturn: item.conditionAtIssue || 'good',
            returnNotes: '',
          };
        }
      });
      setReturnDrafts(initialDrafts);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load issue details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIssue();
  }, [id]);

  const handleDraftChange = (equipmentId, field, value) => {
    setReturnDrafts((prev) => ({
      ...prev,
      [equipmentId]: {
        ...prev[equipmentId],
        [field]: value,
      },
    }));
  };

  const handleProcessReturn = async (e) => {
    e.preventDefault();

    // Collect all items checked for processing in this submission
    const itemsToProcess = Object.entries(returnDrafts)
      .filter(([_, draft]) => draft.selectedForReturn)
      .map(([equipmentId, draft]) => ({
        equipmentId,
        returned: draft.returned,
        conditionAtReturn: draft.returned ? draft.conditionAtReturn : null,
        returnNotes: draft.returnNotes,
      }));

    if (itemsToProcess.length === 0) {
      showToast('Select at least one item to process return for', 'error');
      return;
    }

    try {
      setSubmittingReturn(true);
      await issueService.processReturn(id, { returns: itemsToProcess });
      showToast('Return checklist processed and inventory updated!', 'success');
      fetchIssue();
    } catch (err) {
      showToast(err.response?.data?.message || 'Error processing return', 'error');
    } finally {
      setSubmittingReturn(false);
    }
  };

  if (loading) {
    return (
      <div className="spinner-container">
        <div className="spinner"></div>
      </div>
    );
  }

  if (error || !issue) {
    return (
      <div className="card" style={{ borderColor: 'var(--danger)' }}>
        <h3>Failed to load issue</h3>
        <p>{error || 'Issue record not found'}</p>
        <Link to="/issues" className="btn btn-secondary btn-sm" style={{ marginTop: '1rem' }}>
          Back to Issues
        </Link>
      </div>
    );
  }

  const isClosed = issue.status === 'closed' || issue.status === 'closed_with_issues';
  const unreturnedItems = issue.items.filter((i) => !i.returned);
  const returnedItems = issue.items.filter((i) => i.returned);
  const isOverdue = !isClosed && new Date(issue.expectedReturnDate) < new Date();

  return (
    <div>
      <div className="card-header">
        <div>
          <Link to="/issues" className="btn btn-secondary btn-sm" style={{ marginBottom: '0.5rem' }}>
            <ArrowLeft size={14} /> Back to Issues History
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <h1 className="page-title">{issue.eventName}</h1>
            <StatusBadge status={issue.status} />
            {isOverdue && (
              <span className="badge badge-flag-overdue">
                <Clock size={12} /> OVERDUE
              </span>
            )}
          </div>
          <p className="page-subtitle">
            Issued on {new Date(issue.issueDate).toLocaleDateString()} • Return Due {new Date(issue.expectedReturnDate).toLocaleString()}
          </p>
        </div>
      </div>

      {/* Meta Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
        <div className="card" style={{ marginBottom: 0, padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>BORROWER DETAILS</div>
          <div style={{ fontWeight: 700, fontSize: '1.1rem', marginTop: '0.25rem' }}>{issue.borrowerName}</div>
          <div style={{ color: 'var(--primary)', fontSize: '0.9rem' }}>{issue.borrowerContact}</div>
        </div>

        <div className="card" style={{ marginBottom: 0, padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>STAFF / ISSUED BY</div>
          <div style={{ fontWeight: 700, fontSize: '1.1rem', marginTop: '0.25rem' }}>{issue.issuedBy}</div>
          <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>AV Equipment Desk</div>
        </div>

        <div className="card" style={{ marginBottom: 0, padding: '1.25rem' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>CHECKOUT PROGRESS</div>
          <div style={{ fontWeight: 700, fontSize: '1.1rem', marginTop: '0.25rem' }}>
            {returnedItems.length} of {issue.items.length} items returned
          </div>
          <div style={{ fontSize: '0.85rem', color: unreturnedItems.length > 0 ? 'var(--warning)' : 'var(--success)' }}>
            {unreturnedItems.length > 0 ? `${unreturnedItems.length} items still checked out` : 'All items accounted for'}
          </div>
        </div>
      </div>

      {/* Side-by-side Condition at Issue vs Return Table */}
      <div className="card">
        <h2 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>
          Side-by-Side Verification Table (Issue vs. Return)
        </h2>
        <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
          Compare baseline condition at checkout against physical condition observed upon return.
        </p>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Equipment Asset</th>
                <th>Category</th>
                <th>Condition at Issue</th>
                <th>Issue Handover Notes</th>
                <th>Condition at Return</th>
                <th>Return Inspection Notes</th>
                <th>Item Status & Flags</th>
              </tr>
            </thead>
            <tbody>
              {issue.items.map((item) => (
                <tr key={item._id}>
                  <td>
                    <strong>{item.equipment?.name || 'Item'}</strong>
                    <div style={{ fontSize: '0.8rem' }}>
                      Tag: <code>{item.equipment?.assetTag}</code>
                    </div>
                  </td>
                  <td>{item.equipment?.category}</td>
                  <td>
                    <ConditionBadge condition={item.conditionAtIssue} />
                  </td>
                  <td style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    {item.issueNotes || '—'}
                  </td>
                  <td>
                    {item.returned ? (
                      <ConditionBadge condition={item.conditionAtReturn} />
                    ) : (
                      <span style={{ color: 'var(--danger)', fontWeight: 600 }}>Pending Return</span>
                    )}
                  </td>
                  <td style={{ fontSize: '0.85rem' }}>
                    {item.returnNotes || '—'}
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 600, color: item.returned ? 'var(--success)' : 'var(--warning)' }}>
                        {item.returned ? '✓ Returned' : '⏳ Checked Out'}
                      </span>
                      <FlagBadges flags={item.flags} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Return Checklist Processing Form (If unreturned items exist) */}
      {!isClosed && unreturnedItems.length > 0 && (
        <div className="card" style={{ borderColor: 'var(--primary)', boxShadow: 'var(--shadow-md)' }}>
          <div className="card-header">
            <div>
              <h2 style={{ fontSize: '1.25rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <RotateCcw size={20} /> Process Item Return Checklist
              </h2>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                Inspect returned gear. Mark condition or report missing units. Partial returns are fully supported.
              </p>
            </div>
          </div>

          <form onSubmit={handleProcessReturn}>
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: '40px' }}>Process</th>
                    <th>Equipment</th>
                    <th>Condition at Handover</th>
                    <th style={{ width: '160px' }}>Return Status</th>
                    <th style={{ width: '180px' }}>Condition at Return</th>
                    <th>Return Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {unreturnedItems.map((item) => {
                    const draft = returnDrafts[item.equipment._id] || {
                      selectedForReturn: true,
                      returned: true,
                      conditionAtReturn: item.conditionAtIssue,
                      returnNotes: '',
                    };

                    return (
                      <tr key={item.equipment._id}>
                        <td>
                          <input
                            type="checkbox"
                            checked={draft.selectedForReturn}
                            onChange={(e) => handleDraftChange(item.equipment._id, 'selectedForReturn', e.target.checked)}
                            style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                          />
                        </td>
                        <td>
                          <strong>{item.equipment?.name}</strong>
                          <div style={{ fontSize: '0.8rem' }}>Tag: <code>{item.equipment?.assetTag}</code></div>
                        </td>
                        <td>
                          <ConditionBadge condition={item.conditionAtIssue} />
                        </td>
                        <td>
                          <select
                            className="form-control"
                            disabled={!draft.selectedForReturn}
                            value={draft.returned ? 'true' : 'false'}
                            onChange={(e) => handleDraftChange(item.equipment._id, 'returned', e.target.value === 'true')}
                            style={{
                              borderColor: draft.returned ? 'var(--border-color)' : 'var(--danger)',
                              color: draft.returned ? 'inherit' : 'var(--danger)',
                              fontWeight: draft.returned ? 400 : 700,
                            }}
                          >
                            <option value="true">Returned (Present)</option>
                            <option value="false">Not Returned (Missing)</option>
                          </select>
                        </td>
                        <td>
                          {draft.returned ? (
                            <select
                              className="form-control"
                              disabled={!draft.selectedForReturn}
                              value={draft.conditionAtReturn}
                              onChange={(e) => handleDraftChange(item.equipment._id, 'conditionAtReturn', e.target.value)}
                            >
                              {CONDITIONS.map((cond) => (
                                <option key={cond} value={cond}>{cond}</option>
                              ))}
                            </select>
                          ) : (
                            <span style={{ color: 'var(--danger)', fontSize: '0.85rem', fontWeight: 600 }}>
                              Flagged as Missing
                            </span>
                          )}
                        </td>
                        <td>
                          <input
                            type="text"
                            className="form-control"
                            disabled={!draft.selectedForReturn}
                            placeholder="e.g. Scratched lens, missing adapter"
                            value={draft.returnNotes}
                            onChange={(e) => handleDraftChange(item.equipment._id, 'returnNotes', e.target.value)}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submittingReturn}
              >
                {submittingReturn ? 'Processing...' : 'Submit Return Checklist'}
              </button>
            </div>
          </form>
        </div>
      )}

      {isClosed && (
        <div className="card" style={{ textAlign: 'center', padding: '2rem', backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }}>
          <CheckCircle size={36} color="var(--success)" style={{ margin: '0 auto 0.5rem auto' }} />
          <h3 style={{ color: '#166534', fontSize: '1.2rem' }}>Issue Record Closed</h3>
          <p style={{ color: '#15803d', fontSize: '0.9rem' }}>
            All items have been processed through return inspection.
          </p>
        </div>
      )}
    </div>
  );
}
