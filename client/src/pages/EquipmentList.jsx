import React, { useEffect, useState } from 'react';
import { equipmentService } from '../services/api';
import { StatusBadge, ConditionBadge } from '../components/Badges';
import { useToast } from '../components/ToastContext';
import { Plus, Search, Filter, Edit2, Trash2, X, Check } from 'lucide-react';

const CATEGORIES = ['Microphone', 'Cable', 'Stand', 'Speaker', 'Lighting', 'Other'];
const CONDITIONS = ['new', 'good', 'fair', 'poor', 'damaged'];
const STATUSES = ['available', 'issued', 'missing', 'under_repair'];

export default function EquipmentList() {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modal State for Add / Edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    category: 'Microphone',
    assetTag: '',
    status: 'available',
    condition: 'good',
    notes: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Delete confirmation modal state
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  const fetchEquipment = async () => {
    try {
      setLoading(true);
      const res = await equipmentService.getAll({
        search: search || undefined,
        category: categoryFilter || undefined,
        status: statusFilter || undefined,
        limit: 100,
      });
      setItems(res.data.data);
    } catch (err) {
      showToast(err.response?.data?.message || 'Error loading equipment', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchEquipment();
    }, 250);
    return () => clearTimeout(timer);
  }, [search, categoryFilter, statusFilter]);

  const openAddModal = () => {
    setEditingItem(null);
    setFormData({
      name: '',
      category: 'Microphone',
      assetTag: '',
      status: 'available',
      condition: 'good',
      notes: '',
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      category: item.category,
      assetTag: item.assetTag,
      status: item.status,
      condition: item.condition,
      notes: item.notes || '',
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.name.trim()) errors.name = 'Equipment name is required';
    if (!formData.assetTag.trim()) errors.assetTag = 'Asset tag is required';
    else if (!/^[A-Za-z0-9-_]+$/.test(formData.assetTag.trim())) {
      errors.assetTag = 'Only letters, numbers, hyphens and underscores allowed';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      setSubmitting(true);
      if (editingItem) {
        await equipmentService.update(editingItem._id, formData);
        showToast('Equipment updated successfully', 'success');
      } else {
        await equipmentService.create(formData);
        showToast('Equipment added successfully', 'success');
      }
      setModalOpen(false);
      fetchEquipment();
    } catch (err) {
      if (err.response?.data?.errors) {
        const backendErrors = {};
        err.response.data.errors.forEach((e) => {
          backendErrors[e.field] = e.message;
        });
        setFormErrors(backendErrors);
      }
      showToast(err.response?.data?.message || 'Failed to save equipment', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await equipmentService.delete(id);
      showToast('Equipment deleted successfully', 'success');
      setDeleteConfirmId(null);
      fetchEquipment();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete equipment', 'error');
    }
  };

  return (
    <div>
      <div className="card-header">
        <div>
          <h1 className="page-title">Equipment Inventory</h1>
          <p className="page-subtitle">Manage college AV equipment, asset tags, and baseline conditions</p>
        </div>
        <button className="btn btn-primary" onClick={openAddModal}>
          <Plus size={18} /> Add New Equipment
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="card" style={{ padding: '1rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
          <div>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                className="form-control"
                placeholder="Search name or asset tag..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ paddingLeft: '2.2rem' }}
              />
              <Search size={16} style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            </div>
          </div>

          <div>
            <select
              className="form-control"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <select
              className="form-control"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s.replace('_', ' ')}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Equipment Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div className="spinner-container">
            <div className="spinner"></div>
          </div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <p>No equipment items match the current filters.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Asset Tag</th>
                  <th>Name</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Condition</th>
                  <th>Notes</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item._id}>
                    <td>
                      <code style={{ background: '#f1f5f9', padding: '0.2rem 0.4rem', borderRadius: '4px', fontWeight: 600 }}>
                        {item.assetTag}
                      </code>
                    </td>
                    <td><strong>{item.name}</strong></td>
                    <td>{item.category}</td>
                    <td>
                      <StatusBadge status={item.status} />
                    </td>
                    <td>
                      <ConditionBadge condition={item.condition} />
                    </td>
                    <td style={{ fontSize: '0.85rem', color: 'var(--text-muted)', maxWidth: '240px' }}>
                      {item.notes || '—'}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        className="btn btn-outline btn-sm"
                        style={{ marginRight: '0.4rem' }}
                        onClick={() => openEditModal(item)}
                        aria-label="Edit equipment"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        className="btn btn-outline btn-sm"
                        style={{ color: 'var(--danger)', borderColor: '#fca5a5' }}
                        onClick={() => setDeleteConfirmId(item._id)}
                        disabled={item.status === 'issued'}
                        title={item.status === 'issued' ? 'Cannot delete issued gear' : 'Delete'}
                        aria-label="Delete equipment"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>
                {editingItem ? 'Edit Equipment Unit' : 'Add New Equipment'}
              </h2>
              <button onClick={() => setModalOpen(false)} aria-label="Close modal">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit}>
              <div className="form-group">
                <label className="form-label">Equipment Name *</label>
                <input
                  type="text"
                  name="name"
                  className={`form-control ${formErrors.name ? 'is-invalid' : ''}`}
                  value={formData.name}
                  onChange={handleFormChange}
                  placeholder="e.g. Shure SM58 Dynamic Vocal Mic"
                />
                {formErrors.name && <div className="error-text">{formErrors.name}</div>}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Category *</label>
                  <select
                    name="category"
                    className="form-control"
                    value={formData.category}
                    onChange={handleFormChange}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Asset Tag *</label>
                  <input
                    type="text"
                    name="assetTag"
                    className={`form-control ${formErrors.assetTag ? 'is-invalid' : ''}`}
                    value={formData.assetTag}
                    onChange={handleFormChange}
                    placeholder="e.g. MIC-001"
                    style={{ textTransform: 'uppercase' }}
                  />
                  {formErrors.assetTag && <div className="error-text">{formErrors.assetTag}</div>}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Current Condition</label>
                  <select
                    name="condition"
                    className="form-control"
                    value={formData.condition}
                    onChange={handleFormChange}
                  >
                    {CONDITIONS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select
                    name="status"
                    className="form-control"
                    value={formData.status}
                    onChange={handleFormChange}
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{s.replace('_', ' ')}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Notes</label>
                <textarea
                  name="notes"
                  className="form-control"
                  rows={3}
                  value={formData.notes}
                  onChange={handleFormChange}
                  placeholder="Serial numbers, accessories included, storage bin..."
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                >
                  {submitting ? 'Saving...' : editingItem ? 'Save Changes' : 'Create Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="modal-backdrop" onClick={() => setDeleteConfirmId(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem' }}>Confirm Deletion</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
              Are you sure you want to delete this equipment unit? This action cannot be undone.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button className="btn btn-secondary" onClick={() => setDeleteConfirmId(null)}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={() => handleDelete(deleteConfirmId)}>
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
