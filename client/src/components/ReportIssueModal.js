'use client';

import { useState } from 'react';
import { Flag, X } from 'lucide-react';
import { api } from '@/lib/api';
import styles from './ReportIssueModal.module.css';

const CATEGORIES_BY_TARGET = {
  restaurant: [
    'Food Quality / Hygiene',
    'Wrong or Missing Items',
    'Excessive Preparation Delay',
    'Unprofessional Service',
  ],
  rider: [
    'Late or Delayed Delivery',
    'Rude / Unprofessional Behavior',
    'Damaged or Spilled Food',
    'Order Not Delivered',
  ],
  customer: [
    'Unreachable / Wrong Address',
    'Abusive or Unprofessional Behavior',
    'Refused Paid / COD Delivery',
    'Fraudulent / Repeated Fake Orders',
  ],
};

export default function ReportIssueModal({
  open,
  onClose,
  orderId = '',
  orderNumber = '',
  targetType,
  targetId = '',
  targetName = '',
  onSubmitted,
}) {
  const categories = CATEGORIES_BY_TARGET[targetType] || ['Service Issue'];
  const [category, setCategory] = useState(categories[0]);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/reports', {
        orderId,
        targetType,
        targetId,
        targetName,
        category,
        description,
      });
      setDescription('');
      onSubmitted?.(res.message || 'Report submitted to Admin.');
      onClose?.();
    } catch (err) {
      setError(err.message || 'Could not submit report.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className={styles.backdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className={styles.modal} role="dialog" aria-modal="true" aria-label="Report an issue">
        <div className={styles.header}>
          <div className={styles.titleRow}>
            <Flag size={17} color="var(--danger)" />
            <span>
              Report {targetType ? targetType.replace('_', ' ') : 'Issue'}: {targetName}
            </span>
          </div>
          <button type="button" onClick={onClose} className={styles.closeBtn} aria-label="Close">
            <X size={15} />
          </button>
        </div>

        <p style={{ margin: '0 0 16px', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
          {orderNumber ? `Order ${orderNumber} · ` : ''}
          This report will be reviewed by the Admin moderation team, who can suspend or deactivate
          violating accounts.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="report-category">Issue Category</label>
            <select
              id="report-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="select"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="report-desc">Details</label>
            <textarea
              id="report-desc"
              required
              minLength={6}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe clearly what happened so Admin can verify and take action..."
              className="textarea"
            />
          </div>

          <div className={styles.actions}>
            <button type="button" onClick={onClose} className="btn btn-secondary btn-sm">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn btn-danger btn-sm">
              {submitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
