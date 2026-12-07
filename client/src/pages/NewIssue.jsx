import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { equipmentService, issueService } from '../services/api';
import { useToast } from '../components/ToastContext';
import { ConditionBadge } from '../components/Badges';
import { Plus, Trash2, CheckSquare, Square, ArrowLeft } from 'lucide-react';

const CONDITIONS = ['new', 'good', 'fair', 'poor', 'damaged'];

export default function NewIssue() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [availableGear, setAvailableGear] = useState([]);
  const [loadingGear, setLoadingGear] = useState(true);

  // Form states
  const [formData, setFormData] = useState({
    eventName: '',
    borrowerName: '',
    borrowerContact: '',
    issuedBy: '',
    expectedReturnDate: '',
  });

  // Selected items: array of { equipmentId, conditionAtIssue, issueNotes, itemDetails }
  const [selectedItems, setSelectedItems] = useState([]);
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Search filter for available gear selector
  const [gearSearch, setGearSearch] = useState('');

  useEffect(() => {
    // Set default expected return date to tomorrow at 5 PM
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(17, 0, 0, 0);
    const tzOffset = tomorrow.getTimezoneOffset() * 60000;
    const localISOTime = new Date(tomorrow.getTime() - tzOffset).toISOString().slice(0, 16);

    setFormData((prev) => ({
      ...prev,
      expectedReturnDate: localISOTime,
    }));

    // Fetch available equipment
    equipmentService
      .getAll({ status: 'available', limit: 100 })
      .then((res) => setAvailableGear(res.data.data))
      .catch((err) => showToast('Failed to load available equipment', 'error'))
      .finally(() => setLoadingGear(false));
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const toggleItemSelection = (gear) => {
    const exists = selectedItems.find((i) => i.equipmentId === gear._id);
    if (exists) {
      setSelectedItems((prev) => prev.filter((i) => i.equipmentId !== gear._id));
    } else {
      setSelectedItems((prev) => [
        ...prev,
        {
          equipmentId: gear._id,
          conditionAtIssue: gear.condition || 'good',
          issueNotes: '',
          itemDetails: gear,
        },
      ]);
    }
    if (formErrors.items) {
      setFormErrors((prev) => ({ ...prev, items: null }));
    }
  };

  const handleItemConditionChange = (equipmentId, condition) => {
    setSelectedItems((prev) =>
      prev.map((i) => (i.equipmentId === equipmentId ? { ...i, conditionAtIssue: condition } : i))
    );
  };

  const handleItemNotesChange = (equipmentId, notes) => {
    setSelectedItems((prev) =>
      prev.map((i) => (i.equipmentId === equipmentId ? { ...i, issueNotes: notes } : i))
    );
  };

  const validate = () => {
    const errors = {};
    if (!formData.eventName.trim()) errors.eventName = 'Event name is required';
    if (!formData.borrowerName.trim()) errors.borrowerName = 'Borrower name is required';
    if (!formData.borrowerContact.trim()) {
      errors.borrowerContact = 'Borrower email or phone is required';
    } else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const phoneRegex = /^[0-9+()\-.\s]{7,25}$/;
      if (!emailRegex.test(formData.borrowerContact.trim()) && !phoneRegex.test(formData.borrowerContact.trim())) {
        errors.borrowerContact = 'Enter a valid email address or phone number';
      }
    }
    if (!formData.issuedBy.trim()) errors.issuedBy = 'Staff / Issued By is required';
    if (!formData.expectedReturnDate) errors.expectedReturnDate = 'Expected return date is required';
    else if (new Date(formData.expectedReturnDate) < new Date()) {
      errors.expectedReturnDate = 'Expected return date must be in the future';
    }

    if (selectedItems.length === 0) {
      errors.items = 'Please select at least one piece of equipment to issue';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    try {
      setSubmitting(true);
      const payload = {
        eventName: formData.eventName,
        borrowerName: formData.borrowerName,
        borrowerContact: formData.borrowerContact,
        issuedBy: formData.issuedBy,
        expectedReturnDate: new Date(formData.expectedReturnDate).toISOString(),
        items: selectedItems.map((item) => ({
          equipment: item.equipmentId,
          conditionAtIssue: item.conditionAtIssue,
          issueNotes: item.issueNotes,
        })),
      };

      const res = await issueService.create(payload);
      showToast('Equipment issued successfully!', 'success');
      navigate(`/issues/${res.data.data._id}`);
    } catch (err) {
      if (err.response?.data?.errors) {
        const backendErrors = {};
        err.response.data.errors.forEach((e) => {
          backendErrors[e.field] = e.message;
        });
        setFormErrors(backendErrors);
      }
      showToast(err.response?.data?.message || 'Failed to issue equipment', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredGear = availableGear.filter(
    (g) =>
      g.name.toLowerCase().includes(gearSearch.toLowerCase()) ||
      g.assetTag.toLowerCase().includes(gearSearch.toLowerCase()) ||
      g.category.toLowerCase().includes(gearSearch.toLowerCase())
  );

  return (
    <div>
      <div className="card-header">
        <div>
          <button className="btn btn-secondary btn-sm" onClick={() => navigate(-1)} style={{ marginBottom: '0.5rem' }}>
            <ArrowLeft size={14} /> Back
          </button>
          <h1 className="page-title">Issue Equipment Handover</h1>
          <p className="page-subtitle">Record borrower details, checkout items, and verify condition at handover</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Borrower & Event Metadata */}
        <div className="card">
          <h2 style={{ fontSize: '1.15rem', marginBottom: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
            1. Event & Borrower Information
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Event Name *</label>
              <input
                type="text"
                name="eventName"
                className={`form-control ${formErrors.eventName ? 'is-invalid' : ''}`}
                placeholder="e.g. Annual Tech Symposium 2026"
                value={formData.eventName}
                onChange={handleInputChange}
              />
              {formErrors.eventName && <div className="error-text">{formErrors.eventName}</div>}
            </div>

            <div className="form-group">
              <label className="form-label">Borrower Full Name *</label>
              <input
                type="text"
                name="borrowerName"
                className={`form-control ${formErrors.borrowerName ? 'is-invalid' : ''}`}
                placeholder="e.g. Sarah Jenkins (Student Lead)"
                value={formData.borrowerName}
                onChange={handleInputChange}
              />
              {formErrors.borrowerName && <div className="error-text">{formErrors.borrowerName}</div>}
            </div>

            <div className="form-group">
              <label className="form-label">Borrower Contact (Email or Phone) *</label>
              <input
                type="text"
                name="borrowerContact"
                className={`form-control ${formErrors.borrowerContact ? 'is-invalid' : ''}`}
                placeholder="e.g. sarah.j@college.edu or 555-019-2834"
                value={formData.borrowerContact}
                onChange={handleInputChange}
              />
              {formErrors.borrowerContact && <div className="error-text">{formErrors.borrowerContact}</div>}
            </div>

            <div className="form-group">
              <label className="form-label">Issued By (Staff / Tech Lead) *</label>
              <input
                type="text"
                name="issuedBy"
                className={`form-control ${formErrors.issuedBy ? 'is-invalid' : ''}`}
                placeholder="e.g. David Miller (AV Desk Staff)"
                value={formData.issuedBy}
                onChange={handleInputChange}
              />
              {formErrors.issuedBy && <div className="error-text">{formErrors.issuedBy}</div>}
            </div>

            <div className="form-group">
              <label className="form-label">Expected Return Date & Time *</label>
              <input
                type="datetime-local"
                name="expectedReturnDate"
                className={`form-control ${formErrors.expectedReturnDate ? 'is-invalid' : ''}`}
                value={formData.expectedReturnDate}
                onChange={handleInputChange}
              />
              {formErrors.expectedReturnDate && <div className="error-text">{formErrors.expectedReturnDate}</div>}
            </div>
          </div>
        </div>

        {/* Equipment Selection Checklist */}
        <div className="card">
          <div className="card-header" style={{ marginBottom: '1rem' }}>
            <div>
              <h2 style={{ fontSize: '1.15rem' }}>
                2. Select Equipment Items ({selectedItems.length} selected)
              </h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Only units currently available in inventory can be checked out
              </p>
            </div>
            <input
              type="text"
              placeholder="Search available gear..."
              className="form-control"
              style={{ maxWidth: '250px' }}
              value={gearSearch}
              onChange={(e) => setGearSearch(e.target.value)}
            />
          </div>

          {formErrors.items && (
            <div className="toast-banner toast-error" style={{ position: 'static', marginBottom: '1rem' }}>
              {formErrors.items}
            </div>
          )}

          {loadingGear ? (
            <div className="spinner-container">
              <div className="spinner"></div>
            </div>
          ) : filteredGear.length === 0 ? (
            <div className="empty-state">
              <p>No available equipment matching your search. Add or return gear first.</p>
            </div>
          ) : (
            <div style={{ maxHeight: '280px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)' }}>
              {filteredGear.map((gear) => {
                const isSelected = selectedItems.some((i) => i.equipmentId === gear._id);
                return (
                  <div
                    key={gear._id}
                    onClick={() => toggleItemSelection(gear)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.75rem 1rem',
                      borderBottom: '1px solid var(--border-color)',
                      cursor: 'pointer',
                      backgroundColor: isSelected ? 'var(--primary-light)' : 'white',
                      transition: 'background 0.15s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      {isSelected ? <CheckSquare size={20} color="var(--primary)" /> : <Square size={20} color="#94a3b8" />}
                      <div>
                        <strong>{gear.name}</strong>
                        <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginLeft: '0.5rem' }}>
                          Tag: <code>{gear.assetTag}</code> • {gear.category}
                        </span>
                      </div>
                    </div>
                    <div>
                      <ConditionBadge condition={gear.condition} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Handover Condition Checklist */}
        {selectedItems.length > 0 && (
          <div className="card">
            <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
              3. Handover Condition Verification Checklist
            </h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
              Verify condition and record any pre-existing scratches, accessories, or cable state before handover.
            </p>

            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Asset & Name</th>
                    <th>Baseline Condition</th>
                    <th style={{ width: '180px' }}>Condition at Handover</th>
                    <th>Handover Notes</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedItems.map((item) => (
                    <tr key={item.equipmentId}>
                      <td>
                        <strong>{item.itemDetails.name}</strong>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          Tag: <code>{item.itemDetails.assetTag}</code>
                        </div>
                      </td>
                      <td>
                        <ConditionBadge condition={item.itemDetails.condition} />
                      </td>
                      <td>
                        <select
                          className="form-control"
                          value={item.conditionAtIssue}
                          onChange={(e) => handleItemConditionChange(item.equipmentId, e.target.value)}
                        >
                          {CONDITIONS.map((cond) => (
                            <option key={cond} value={cond}>{cond}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="e.g. Tested clean, includes pouch"
                          value={item.issueNotes}
                          onChange={(e) => handleItemNotesChange(item.equipmentId, e.target.value)}
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ color: 'var(--danger)', borderColor: '#fca5a5' }}
                          onClick={() => toggleItemSelection(item.itemDetails)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Submit Actions */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginBottom: '2rem' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate('/issues')}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting || selectedItems.length === 0}
            style={{ minWidth: '180px' }}
          >
            {submitting ? 'Creating Issue...' : `Confirm & Issue (${selectedItems.length} items)`}
          </button>
        </div>
      </form>
    </div>
  );
}
