'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import {
  formatCurrency,
  formatDateTime,
  formatOrderStatus,
  formatPaymentMethod,
} from '@/lib/format';
import styles from './orderDetail.module.css';

const STEPS = [
  { key: 'pending', label: 'Order Placed' },
  { key: 'confirmed', label: 'Confirmed by Kitchen' },
  { key: 'preparing', label: 'Preparing Food' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];

export default function OrderTrackingPage() {
  const params = useParams();
  const orderId = params?.id;
  const { loading: authLoading, isAuthenticated } = useAuth();

  const [order, setOrder] = useState(null);
  const [payments, setPayments] = useState([]);
  const [reviewedFoodIds, setReviewedFoodIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [advancing, setAdvancing] = useState(false);
  const [error, setError] = useState('');

  // Review form state per foodId
  const [reviewDrafts, setReviewDrafts] = useState({});
  const [reviewSubmitting, setReviewSubmitting] = useState({});
  const [reviewMessage, setReviewMessage] = useState({});

  useEffect(() => {
    if (authLoading || !isAuthenticated || !orderId) {
      setLoading(false);
      return;
    }

    let active = true;

    async function loadOrder() {
      setLoading(true);
      setError('');
      try {
        const res = await api.get(`/orders/${orderId}`);
        if (active) {
          setOrder(res.order);
          setPayments(res.payments || []);
          setReviewedFoodIds(res.reviewedFoodIds || []);
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load order details.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadOrder();
    return () => {
      active = false;
    };
  }, [orderId, authLoading, isAuthenticated]);

  async function handleAdvanceStatus() {
    if (!order) return;
    setError('');
    setAdvancing(true);
    try {
      const res = await api.patch(`/orders/${order._id}/advance-demo`, {});
      setOrder(res.order);
    } catch (err) {
      setError(err.message || 'Unable to advance order status.');
    } finally {
      setAdvancing(false);
    }
  }

  function updateDraft(foodId, field, value) {
    setReviewDrafts((prev) => ({
      ...prev,
      [foodId]: {
        rating: prev[foodId]?.rating || 5,
        comment: prev[foodId]?.comment || '',
        [field]: value,
      },
    }));
  }

  async function handleSubmitReview(e, foodId) {
    e.preventDefault();
    const draft = reviewDrafts[foodId] || { rating: 5, comment: '' };
    setReviewSubmitting((prev) => ({ ...prev, [foodId]: true }));
    setReviewMessage((prev) => ({ ...prev, [foodId]: null }));

    try {
      await api.post('/reviews', {
        orderId: order._id,
        foodId,
        rating: draft.rating,
        comment: draft.comment,
      });
      setReviewedFoodIds((prev) => [...prev, foodId]);
      setReviewMessage((prev) => ({
        ...prev,
        [foodId]: { type: 'success', text: 'Review submitted! Rating updated on the dish page.' },
      }));
    } catch (err) {
      setReviewMessage((prev) => ({
        ...prev,
        [foodId]: { type: 'error', text: err.message || 'Could not submit review.' },
      }));
    } finally {
      setReviewSubmitting((prev) => ({ ...prev, [foodId]: false }));
    }
  }

  if (authLoading || loading) {
    return <p className="page-subtitle">Loading order tracking...</p>;
  }

  if (!isAuthenticated) {
    return (
      <div className="empty-state">
        <h3>Sign in required</h3>
        <p>Please log in to track your order.</p>
        <Link href="/login" className="btn btn-primary">
          Go to Login
        </Link>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="empty-state">
        <h3>Order not found</h3>
        <p>{error || 'This order could not be located.'}</p>
        <Link href="/orders" className="btn btn-secondary">
          Back to Orders
        </Link>
      </div>
    );
  }

  const currentStepIndex = STEPS.findIndex((s) => s.key === order.status);
  const historyMap = new Map((order.statusHistory || []).map((entry) => [entry.status, entry]));
  const isDelivered = order.status === 'delivered';

  return (
    <div>
      <Link href="/orders" className={styles.backLink}>
        ← Back to Orders
      </Link>

      <div className={styles.headerRow}>
        <div>
          <h1 className="page-title">Order {order.orderNumber}</h1>
          <div className={styles.badges}>
            <span className={`status-pill status-${order.status}`}>
              {formatOrderStatus(order.status)}
            </span>
            <span className={`status-pill status-${order.paymentStatus}`}>
              Payment: {order.paymentStatus}
            </span>
            <span style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              Placed {formatDateTime(order.createdAt)}
            </span>
          </div>
        </div>

        {order.paymentStatus !== 'paid' && (
          <Link href={`/checkout/pay/${order._id}`} className="btn btn-primary">
            Complete Demo Payment
          </Link>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className={styles.grid}>
        <section className="card">
          <h2 style={{ margin: '0 0 18px', fontSize: '1.1rem', fontWeight: 600 }}>
            Delivery Progress
          </h2>

          <div className={styles.timeline}>
            {STEPS.map((step, index) => {
              const reached = index <= currentStepIndex;
              const historyEntry = historyMap.get(step.key);
              const isLast = index === STEPS.length - 1;

              return (
                <div key={step.key} className={styles.step}>
                  <div className={styles.stepIndicator}>
                    <span className={`${styles.dot} ${reached ? styles.dotDone : ''}`} />
                    {!isLast && (
                      <span
                        className={`${styles.line} ${index < currentStepIndex ? styles.lineDone : ''}`}
                      />
                    )}
                  </div>
                  <div>
                    <div className={`${styles.stepTitle} ${!reached ? styles.stepMuted : ''}`}>
                      {step.label}
                    </div>
                    {historyEntry ? (
                      <div className={styles.stepTime}>
                        {formatDateTime(historyEntry.timestamp)} — {historyEntry.note}
                      </div>
                    ) : (
                      <div className={styles.stepTime}>Waiting</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className={styles.demoBar}>
            <span className={styles.demoLabel}>
              Phase 1 Practicum Helper: simulate restaurant & rider progress
            </span>
            <button
              type="button"
              onClick={handleAdvanceStatus}
              disabled={advancing || isDelivered}
              className="btn btn-secondary btn-sm"
            >
              {isDelivered
                ? 'Order Delivered'
                : advancing
                  ? 'Advancing...'
                  : 'Demo: Advance Order Status'}
            </button>
          </div>
        </section>

        <aside style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="card">
            <h2 style={{ margin: '0 0 14px', fontSize: '1.05rem', fontWeight: 600 }}>
              Order Summary
            </h2>
            {order.items.map((item) => (
              <div key={item.foodId} className={styles.summaryRow}>
                <Link href={`/foods/${item.foodId}`}>
                  {item.name} × {item.quantity}
                </Link>
                <span>{formatCurrency(item.price * item.quantity)}</span>
              </div>
            ))}
            <div style={{ borderTop: '1px solid var(--border)', margin: '12px 0' }} />
            <div className={styles.summaryRow}>
              <span>Subtotal</span>
              <span>{formatCurrency(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className={styles.summaryRow} style={{ color: 'var(--success)' }}>
                <span>Discount ({order.promoCode})</span>
                <span>−{formatCurrency(order.discount)}</span>
              </div>
            )}
            <div className={styles.summaryRow}>
              <span>Delivery fee</span>
              <span>{formatCurrency(order.deliveryFee)}</span>
            </div>
            <div className={styles.totalRow}>
              <span>Total</span>
              <span>{formatCurrency(order.totalAmount)}</span>
            </div>
          </div>

          <div className="card">
            <h2 style={{ margin: '0 0 12px', fontSize: '1.05rem', fontWeight: 600 }}>
              Delivery & Payment
            </h2>
            <p style={{ margin: '0 0 6px', fontSize: '0.9rem' }}>
              <strong>{order.deliveryAddress.fullName}</strong> · {order.deliveryAddress.phone}
            </p>
            <p style={{ margin: '0 0 6px', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              {order.deliveryAddress.street}, {order.deliveryAddress.city}
            </p>
            {order.deliveryAddress.notes && (
              <p style={{ margin: '0 0 12px', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                Note: {order.deliveryAddress.notes}
              </p>
            )}
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: '12px', fontSize: '0.86rem' }}>
              <div>
                Method: <strong>{formatPaymentMethod(order.paymentMethod)}</strong>
              </div>
              {payments.length > 0 && (
                <div style={{ color: 'var(--text-muted)', marginTop: '4px' }}>
                  Latest Ref: <code>{payments[0].transactionRef}</code> ({payments[0].status})
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {isDelivered && (
        <section className={styles.reviewSection}>
          <div className="section-heading">
            <h2>Rate Your Dishes</h2>
          </div>

          {order.items.map((item) => {
            const alreadyReviewed = reviewedFoodIds.includes(item.foodId);
            const draft = reviewDrafts[item.foodId] || { rating: 5, comment: '' };
            const feedback = reviewMessage[item.foodId];

            return (
              <div key={item.foodId} className={styles.reviewItemCard}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    marginBottom: '12px',
                  }}
                >
                  <div>
                    <Link
                      href={`/foods/${item.foodId}`}
                      style={{ fontWeight: 600, fontSize: '0.98rem' }}
                    >
                      {item.name}
                    </Link>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                      {item.restaurantName}
                    </div>
                  </div>
                  <Link href={`/foods/${item.foodId}`} className="text-link">
                    View dish page →
                  </Link>
                </div>

                {feedback && (
                  <div
                    className={`alert ${
                      feedback.type === 'success' ? 'alert-success' : 'alert-error'
                    }`}
                  >
                    {feedback.text}
                  </div>
                )}

                {alreadyReviewed ? (
                  <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--success)' }}>
                    ✓ You have reviewed this dish.
                  </p>
                ) : (
                  <form onSubmit={(e) => handleSubmitReview(e, item.foodId)}>
                    <div className={styles.starPicker} role="radiogroup" aria-label="Star rating">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => updateDraft(item.foodId, 'rating', star)}
                          className={`${styles.starBtn} ${
                            draft.rating >= star ? styles.starActive : ''
                          }`}
                          aria-label={`${star} star${star > 1 ? 's' : ''}`}
                        >
                          ★
                        </button>
                      ))}
                    </div>

                    <div className="field">
                      <label htmlFor={`comment-${item.foodId}`}>Comment (optional)</label>
                      <textarea
                        id={`comment-${item.foodId}`}
                        value={draft.comment}
                        onChange={(e) => updateDraft(item.foodId, 'comment', e.target.value)}
                        placeholder="Share how the dish tasted, portion size, or packaging..."
                        className="textarea"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={Boolean(reviewSubmitting[item.foodId])}
                      className="btn btn-primary btn-sm"
                    >
                      {reviewSubmitting[item.foodId] ? 'Submitting...' : 'Submit Review'}
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
