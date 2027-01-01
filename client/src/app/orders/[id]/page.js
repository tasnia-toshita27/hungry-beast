'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, CheckCircle2, Flag, MapPin, Star } from 'lucide-react';
import { api } from '@/lib/api';
import { useRealtimeEvents } from '@/lib/useRealtimeEvents';
import { useAuth } from '@/context/AuthContext';
import ReportIssueModal from '@/components/ReportIssueModal';
import {
  formatCurrency,
  formatDateTime,
  formatOrderStatus,
  formatPaymentMethod,
} from '@/lib/format';
import styles from './orderDetail.module.css';

const STEPS = [
  { key: 'pending', label: 'Order Placed & Paid' },
  { key: 'confirmed', label: 'Accepted by Restaurant' },
  { key: 'preparing', label: 'Preparing Food & Assigning Rider' },
  { key: 'out_for_delivery', label: 'Handed Over to Rider · Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];

export default function OrderTrackingPage() {
  const params = useParams();
  const orderId = params?.id;
  const { loading: authLoading, isAuthenticated } = useAuth();

  const [order, setOrder] = useState(null);
  const [payments, setPayments] = useState([]);
  const [reviewedFoodIds, setReviewedFoodIds] = useState([]);
  const [riderReview, setRiderReview] = useState(null);
  const [riderInfo, setRiderInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Food review state
  const [reviewDrafts, setReviewDrafts] = useState({});
  const [reviewSubmitting, setReviewSubmitting] = useState({});
  const [reviewMessage, setReviewMessage] = useState({});

  // Rider review state
  const [riderRating, setRiderRating] = useState(5);
  const [riderComment, setRiderComment] = useState('');
  const [submittingRiderReview, setSubmittingRiderReview] = useState(false);
  const [riderReviewFeedback, setRiderReviewFeedback] = useState(null);
  const [reportModal, setReportModal] = useState(null);
  const [reportNotice, setReportNotice] = useState('');

  async function loadOrder() {
    if (!orderId) return;
    setError('');
    try {
      const res = await api.get(`/orders/${orderId}`);
      setOrder(res.order);
      setPayments(res.payments || []);
      setReviewedFoodIds(res.reviewedFoodIds || []);
      setRiderReview(res.riderReview || null);
      setRiderInfo(res.rider || null);
    } catch (err) {
      setError(err.message || 'Unable to load order details.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (authLoading || !isAuthenticated || !orderId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    loadOrder();
  }, [orderId, authLoading, isAuthenticated]);

  useRealtimeEvents({
    onOrderUpdated: ({ order: updated }) => {
      if (updated && updated._id === orderId) {
        loadOrder();
      }
    },
    onRiderUpdated: ({ rider }) => {
      if (rider && order?.riderId === rider._id) {
        setRiderInfo(rider);
      }
    },
  });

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

  async function handleSubmitRiderReview(e) {
    e.preventDefault();
    setSubmittingRiderReview(true);
    setRiderReviewFeedback(null);

    try {
      const res = await api.post('/reviews/rider', {
        orderId: order._id,
        rating: riderRating,
        comment: riderComment,
      });
      setRiderReview(res.review);
      if (res.rider) setRiderInfo(res.rider);
      setRiderReviewFeedback({
        type: 'success',
        text: `Thank you! Your ${riderRating}-star rating for ${order.riderName} has been recorded.`,
      });
    } catch (err) {
      setRiderReviewFeedback({
        type: 'error',
        text: err.message || 'Could not submit rider rating.',
      });
    } finally {
      setSubmittingRiderReview(false);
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
  // Keep latest note per status step
  const historyMap = new Map();
  (order.statusHistory || []).forEach((entry) => {
    historyMap.set(entry.status, entry);
  });
  const isDelivered = order.status === 'delivered';

  function getLiveStageHint() {
    if (order.paymentStatus !== 'paid') {
      return 'Complete payment so the restaurant receives your order.';
    }
    switch (order.status) {
      case 'pending':
        return 'Payment received. Waiting for the restaurant to accept your order.';
      case 'confirmed':
        return 'The restaurant accepted your order and will begin preparing soon.';
      case 'preparing':
        return order.riderName
          ? `Kitchen is preparing your food. Rider ${order.riderName} is assigned for pickup.`
          : 'Kitchen is preparing your food and notifying nearby available riders.';
      case 'out_for_delivery':
        return `Food has been handed over to ${order.riderName || 'your rider'} and left for delivery!`;
      case 'delivered':
        return `Order delivered${order.riderName ? ` by ${order.riderName}` : ''}. Enjoy your meal!`;
      default:
        return '';
    }
  }

  return (
    <div>
      <Link href="/orders" className={styles.backLink} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
        <ArrowLeft size={15} /> Back to Orders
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
            Complete Payment
          </Link>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {reportNotice && <div className="alert alert-success">{reportNotice}</div>}

      <div className={styles.grid}>
        <section className="card">
          <h2 style={{ margin: '0 0 6px', fontSize: '1.1rem', fontWeight: 600 }}>
            Live Delivery Progress
          </h2>
          <p style={{ margin: '0 0 18px', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            {getLiveStageHint()}
          </p>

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
        </section>

        <aside style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {order.riderId && (
            <div className="card">
              <h2 style={{ margin: '0 0 10px', fontSize: '1.05rem', fontWeight: 600 }}>
                Delivery Rider
              </h2>
              <div style={{ fontWeight: 600, fontSize: '0.96rem' }}>{order.riderName}</div>
              <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                {order.riderPhone}
                {riderInfo?.vehicleType ? ` · ${riderInfo.vehicleType}` : ''}
                {riderInfo?.ratingCount > 0
                  ? ` · ★ ${riderInfo.ratingAvg} (${riderInfo.ratingCount})`
                  : ''}
              </div>
              <div style={{ marginTop: '10px', fontSize: '0.84rem' }}>
                {order.status === 'out_for_delivery' ? (
                  <span className="status-pill status-pending">
                    Food Handed Over · On the Way
                  </span>
                ) : order.status === 'delivered' ? (
                  <span className="status-pill status-delivered">Delivered</span>
                ) : (
                  <span className="status-pill">Heading to Restaurant for Pickup</span>
                )}
              </div>
            </div>
          )}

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
              Delivery &amp; Payment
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
            {order.deliveryAddress.lat && order.deliveryAddress.lng && (
              <p
                style={{
                  margin: '0 0 12px',
                  fontSize: '0.8rem',
                  color: 'var(--success)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <MapPin size={13} /> GPS Pin shared ({Number(order.deliveryAddress.lat).toFixed(4)},{' '}
                {Number(order.deliveryAddress.lng).toFixed(4)})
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

          <div className="card">
            <h2 style={{ margin: '0 0 8px', fontSize: '1.02rem', fontWeight: 600 }}>
              Need Help or Report an Issue?
            </h2>
            <p style={{ margin: '0 0 14px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Report a problem with the restaurant or delivery rider directly to Admin moderation.
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {order.items[0] && (
                <button
                  type="button"
                  onClick={() =>
                    setReportModal({
                      targetType: 'restaurant',
                      targetId: order.items[0].restaurantId || '',
                      targetName: order.items[0].restaurantName,
                    })
                  }
                  className="btn btn-danger btn-sm"
                >
                  <Flag size={13} /> Report Restaurant
                </button>
              )}
              {order.riderId && (
                <button
                  type="button"
                  onClick={() =>
                    setReportModal({
                      targetType: 'rider',
                      targetId: order.riderId,
                      targetName: order.riderName,
                    })
                  }
                  className="btn btn-danger btn-sm"
                >
                  <Flag size={13} /> Report Rider
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>

      <ReportIssueModal
        open={Boolean(reportModal)}
        onClose={() => setReportModal(null)}
        orderId={order._id}
        orderNumber={order.orderNumber}
        targetType={reportModal?.targetType}
        targetId={reportModal?.targetId}
        targetName={reportModal?.targetName}
        onSubmitted={(msg) => setReportNotice(msg)}
      />

      {isDelivered && order.riderId && (
        <section className={styles.reviewSection}>
          <div className="section-heading">
            <h2>Rate Your Rider</h2>
          </div>

          <div className={styles.reviewItemCard}>
            <div style={{ marginBottom: '12px' }}>
              <div style={{ fontWeight: 600, fontSize: '0.98rem' }}>{order.riderName}</div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Delivered your order
                {riderInfo?.ratingCount > 0
                  ? ` · Current rating ★ ${riderInfo.ratingAvg} (${riderInfo.ratingCount})`
                  : ''}
              </div>
            </div>

            {riderReviewFeedback && (
              <div
                className={`alert ${
                  riderReviewFeedback.type === 'success' ? 'alert-success' : 'alert-error'
                }`}
              >
                {riderReviewFeedback.text}
              </div>
            )}

            {riderReview ? (
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle2 size={15} /> You rated {order.riderName} {riderReview.rating}/5 stars
                {riderReview.comment ? ` — "${riderReview.comment}"` : ''}.
              </p>
            ) : (
              <form onSubmit={handleSubmitRiderReview}>
                <div className={styles.starPicker} role="radiogroup" aria-label="Rider star rating">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRiderRating(star)}
                      className={`${styles.starBtn} ${
                        riderRating >= star ? styles.starActive : ''
                      }`}
                      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                      aria-label={`${star} star${star > 1 ? 's' : ''}`}
                    >
                      <Star
                        size={16}
                        fill={riderRating >= star ? 'var(--accent)' : 'none'}
                        color={riderRating >= star ? 'var(--accent)' : 'var(--text-muted)'}
                      />
                    </button>
                  ))}
                </div>

                <div className="field">
                  <label htmlFor="rider-comment">Feedback for rider (optional)</label>
                  <textarea
                    id="rider-comment"
                    value={riderComment}
                    onChange={(e) => setRiderComment(e.target.value)}
                    placeholder="Timely delivery, polite service, food arrived in great condition..."
                    className="textarea"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingRiderReview}
                  className="btn btn-primary btn-sm"
                >
                  {submittingRiderReview ? 'Submitting...' : 'Submit Rider Rating'}
                </button>
              </form>
            )}
          </div>
        </section>
      )}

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
                    <span>View dish page</span> <ArrowRight size={14} />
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
                  <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <CheckCircle2 size={15} /> You have reviewed this dish.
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
                          style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                          aria-label={`${star} star${star > 1 ? 's' : ''}`}
                        >
                          <Star
                            size={16}
                            fill={draft.rating >= star ? 'var(--accent)' : 'none'}
                            color={draft.rating >= star ? 'var(--accent)' : 'var(--text-muted)'}
                          />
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
