'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { formatCurrency, formatDateTime, formatPromoExpiry } from '@/lib/format';
import styles from './PromoManager.module.css';

const EMPTY_FORM = {
  code: '',
  title: '',
  description: '',
  discountType: 'percentage',
  discountValue: '10',
  maxDiscount: '150',
  minOrderAmount: '250',
  durationValue: '7',
  durationUnit: 'days',
};

export default function PromoManager({ apiPrefix, offers, onOffersChange, onNotice, onError }) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  }

  function openEdit(offer) {
    setEditingId(offer._id);
    setForm({
      code: offer.code,
      title: offer.title,
      description: offer.description || '',
      discountType: offer.discountType || 'percentage',
      discountValue: String(offer.discountValue ?? 10),
      maxDiscount: String(offer.maxDiscount ?? offer.discountValue ?? 100),
      minOrderAmount: String(offer.minOrderAmount ?? 0),
      durationValue: String(offer.durationValue ?? 7),
      durationUnit: offer.durationUnit || 'days',
    });
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    onError?.('');

    const payload = {
      code: form.code.trim().toUpperCase(),
      title: form.title.trim(),
      description: form.description.trim(),
      discountType: form.discountType,
      discountValue: Number(form.discountValue),
      maxDiscount:
        form.discountType === 'flat' ? Number(form.discountValue) : Number(form.maxDiscount),
      minOrderAmount: Number(form.minOrderAmount) || 0,
      durationValue: Number(form.durationValue),
      durationUnit: form.durationUnit,
    };

    try {
      if (editingId) {
        const res = await api.patch(`${apiPrefix}/offers/${editingId}`, payload);
        onOffersChange(offers.map((o) => (o._id === editingId ? res.offer : o)));
        onNotice?.(
          `Promo ${res.offer.code} updated (valid for ${res.offer.durationValue} ${res.offer.durationUnit}).`
        );
      } else {
        const res = await api.post(`${apiPrefix}/offers`, payload);
        onOffersChange([res.offer, ...offers]);
        onNotice?.(
          `Promo ${res.offer.code} created (valid for ${res.offer.durationValue} ${res.offer.durationUnit}).`
        );
      }
      closeForm();
    } catch (err) {
      onError?.(err.message || 'Could not save promo code.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(offer) {
    setBusyId(offer._id);
    onError?.('');
    try {
      const res = await api.patch(`${apiPrefix}/offers/${offer._id}`, {
        isActive: !offer.isActive,
      });
      onOffersChange(offers.map((o) => (o._id === offer._id ? res.offer : o)));
      onNotice?.(`Promo ${offer.code} ${res.offer.isActive ? 'activated' : 'paused'}.`);
    } catch (err) {
      onError?.(err.message || 'Failed to update promo status.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(offer) {
    setBusyId(offer._id);
    onError?.('');
    try {
      await api.delete(`${apiPrefix}/offers/${offer._id}`);
      onOffersChange(offers.filter((o) => o._id !== offer._id));
      onNotice?.(`Promo ${offer.code} deleted.`);
    } catch (err) {
      onError?.(err.message || 'Failed to delete promo code.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className={styles.bar}>
        <span className={styles.hint}>
          Create, edit, set expiry duration (minutes, hours, or days), pause, or delete promo codes.
        </span>
        <button
          type="button"
          onClick={() => (showForm && !editingId ? closeForm() : openCreate())}
          className="btn btn-primary btn-sm"
        >
          {showForm && !editingId ? 'Close Form' : '+ Create Promo'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className={styles.formCard}>
          <div className={styles.formHeader}>
            <h2>{editingId ? `Edit Promo Code (${form.code})` : 'Create Promo Offer'}</h2>
            <button type="button" onClick={closeForm} className="btn btn-ghost btn-sm">
              Cancel
            </button>
          </div>

          <div className={styles.gridTwo}>
            <div className="field">
              <label htmlFor={`${apiPrefix}-offer-code`}>Promo Code</label>
              <input
                id={`${apiPrefix}-offer-code`}
                type="text"
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="e.g. FLASH30"
                className="input"
              />
            </div>

            <div className="field">
              <label htmlFor={`${apiPrefix}-offer-title`}>Title</label>
              <input
                id={`${apiPrefix}-offer-title`}
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. 30-Minute Flash Discount"
                className="input"
              />
            </div>
          </div>

          <div className={styles.gridThree}>
            <div className="field">
              <label htmlFor={`${apiPrefix}-offer-type`}>Discount Type</label>
              <select
                id={`${apiPrefix}-offer-type`}
                value={form.discountType}
                onChange={(e) => setForm({ ...form, discountType: e.target.value })}
                className="select"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="flat">Flat Amount (৳)</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor={`${apiPrefix}-offer-val`}>
                Discount Value ({form.discountType === 'percentage' ? '%' : '৳'})
              </label>
              <input
                id={`${apiPrefix}-offer-val`}
                type="number"
                min="1"
                required
                value={form.discountValue}
                onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                className="input"
              />
            </div>

            <div className="field">
              <label htmlFor={`${apiPrefix}-offer-min`}>Min Order (৳)</label>
              <input
                id={`${apiPrefix}-offer-min`}
                type="number"
                min="0"
                value={form.minOrderAmount}
                onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })}
                className="input"
              />
            </div>
          </div>

          <div className={styles.gridThree}>
            <div className="field">
              <label htmlFor={`${apiPrefix}-offer-duration`}>
                {editingId ? 'Reset Availability Duration' : 'Available For'}
              </label>
              <div className={styles.durationRow}>
                <input
                  id={`${apiPrefix}-offer-duration`}
                  type="number"
                  min="1"
                  required
                  value={form.durationValue}
                  onChange={(e) => setForm({ ...form, durationValue: e.target.value })}
                  className="input"
                  aria-label="Duration amount"
                />
                <select
                  value={form.durationUnit}
                  onChange={(e) => setForm({ ...form, durationUnit: e.target.value })}
                  className="select"
                  aria-label="Duration unit"
                >
                  <option value="minutes">Minutes</option>
                  <option value="hours">Hours</option>
                  <option value="days">Days</option>
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor={`${apiPrefix}-offer-max`}>Max Discount Cap (৳)</label>
              <input
                id={`${apiPrefix}-offer-max`}
                type="number"
                min="1"
                disabled={form.discountType === 'flat'}
                value={form.discountType === 'flat' ? form.discountValue : form.maxDiscount}
                onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })}
                className="input"
              />
            </div>

            <div className="field">
              <label htmlFor={`${apiPrefix}-offer-desc`}>Description</label>
              <input
                id={`${apiPrefix}-offer-desc`}
                type="text"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Customer-facing promo details"
                className="input"
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <button type="button" onClick={closeForm} className="btn btn-secondary btn-sm">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn btn-primary btn-sm">
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Promo Code'}
            </button>
          </div>
        </form>
      )}

      {offers.length === 0 ? (
        <div className="empty-state">
          <h3>No promo codes yet</h3>
          <p>Create a promo offer with a custom minute, hour, or day duration.</p>
        </div>
      ) : (
        <div className={styles.list}>
          {offers.map((offer) => {
            const isExpired = new Date(offer.expiresAt).getTime() <= Date.now();
            const isBusy = busyId === offer._id;

            return (
              <div key={offer._id} className={styles.card}>
                <div className={styles.main}>
                  <div className={styles.titleRow}>
                    <span className={styles.promoCode}>{offer.code}</span>
                    <span>{offer.title}</span>
                    {isExpired ? (
                      <span className="status-pill status-failed">Expired</span>
                    ) : offer.isActive ? (
                      <span className="status-pill status-paid">Active</span>
                    ) : (
                      <span className="status-pill status-pending">Paused</span>
                    )}
                  </div>
                  <div className={styles.meta}>
                    {offer.discountType === 'percentage'
                      ? `${offer.discountValue}% off (up to ${formatCurrency(offer.maxDiscount)})`
                      : `Flat ${formatCurrency(offer.discountValue)} off`}{' '}
                    · Min order {formatCurrency(offer.minOrderAmount)} ·{' '}
                    <strong>{formatPromoExpiry(offer.expiresAt)}</strong> (until{' '}
                    {formatDateTime(offer.expiresAt)})
                    {offer.description ? ` · ${offer.description}` : ''}
                  </div>
                </div>

                <div className={styles.actions}>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => openEdit(offer)}
                    className="btn btn-secondary btn-sm"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggle(offer)}
                    className="btn btn-secondary btn-sm"
                  >
                    {offer.isActive ? 'Pause' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDelete(offer)}
                    className="btn btn-danger btn-sm"
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
