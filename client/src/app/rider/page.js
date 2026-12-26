'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useRealtimeEvents } from '@/lib/useRealtimeEvents';
import { useAuth } from '@/context/AuthContext';
import { formatCurrency, formatDateTime, formatOrderStatus } from '@/lib/format';
import styles from './rider.module.css';

export default function RiderDashboardPage() {
  const { user, loading: authLoading, isAuthenticated } = useAuth();

  const [activeTab, setActiveTab] = useState('available');
  const [rider, setRider] = useState(null);
  const [stats, setStats] = useState(null);
  const [availableTasks, setAvailableTasks] = useState([]);
  const [activeDeliveries, setActiveDeliveries] = useState([]);
  const [completedDeliveries, setCompletedDeliveries] = useState([]);
  const [reviews, setReviews] = useState([]);

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [togglingOnline, setTogglingOnline] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/rider/dashboard');
      setRider(res.rider || null);
      setStats(res.stats || null);
      setAvailableTasks(res.availableTasks || []);
      setActiveDeliveries(res.activeDeliveries || []);
      setCompletedDeliveries(res.completedDeliveries || []);
      setReviews(res.reviews || []);
    } catch (err) {
      setError(err.message || 'Unable to load rider dashboard.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated || (user.role !== 'rider' && user.role !== 'admin')) {
      setLoading(false);
      return;
    }
    loadDashboard();
  }, [authLoading, isAuthenticated, user]);

  useRealtimeEvents({
    onOrderUpdated: () => {
      if (isAuthenticated && (user?.role === 'rider' || user?.role === 'admin')) {
        loadDashboard();
      }
    },
    onRiderUpdated: () => {
      if (isAuthenticated && (user?.role === 'rider' || user?.role === 'admin')) {
        loadDashboard();
      }
    },
  });

  function flashNotice(message) {
    setNotice(message);
    setTimeout(() => {
      setNotice((curr) => (curr === message ? '' : curr));
    }, 3500);
  }

  async function handleToggleAvailability() {
    if (!rider) return;
    setTogglingOnline(true);
    setError('');
    try {
      const nextState = rider.isAvailable === false;
      const res = await api.patch('/rider/availability', { isAvailable: nextState });
      setRider(res.rider);
      flashNotice(
        res.rider.isAvailable
          ? 'You are now Online and receiving nearby delivery tasks.'
          : 'You are now Offline. New nearby tasks are paused.'
      );
      await loadDashboard();
    } catch (err) {
      setError(err.message || 'Failed to update availability.');
    } finally {
      setTogglingOnline(false);
    }
  }

  async function handleAcceptTask(order) {
    setBusyId(order._id);
    setError('');
    try {
      await api.post(`/rider/tasks/${order._id}/accept`, {});
      flashNotice(
        `Accepted order ${order.orderNumber}. Head to the restaurant for food handover.`
      );
      setActiveTab('active');
      await loadDashboard();
    } catch (err) {
      setError(err.message || 'Could not accept this delivery task.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkDelivered(order) {
    setBusyId(order._id);
    setError('');
    try {
      await api.patch(`/rider/deliveries/${order._id}/deliver`, {});
      flashNotice(
        `Order ${order.orderNumber} marked as delivered! Customer and restaurant have been notified.`
      );
      await loadDashboard();
    } catch (err) {
      setError(err.message || 'Could not mark order as delivered.');
    } finally {
      setBusyId(null);
    }
  }

  if (authLoading || loading) {
    return <p className="page-subtitle">Loading Rider Dashboard...</p>;
  }

  if (!isAuthenticated) {
    return (
      <div className="empty-state">
        <h3>Sign in required</h3>
        <p>Log in with a rider account to accept nearby delivery tasks and complete deliveries.</p>
        <Link href="/login" className="btn btn-primary">
          Go to Login
        </Link>
      </div>
    );
  }

  if (user.role !== 'rider' && user.role !== 'admin') {
    return (
      <div className="empty-state">
        <h3>Rider access required</h3>
        <p>
          You are signed in as <strong>{user.role.replace('_', ' ')}</strong>. Switch to the Rider
          demo account to access this dashboard.
        </p>
        <Link href="/login" className="btn btn-primary">
          Switch Account
        </Link>
      </div>
    );
  }

  const isOnline = rider?.isAvailable !== false;

  return (
    <div>
      <div className={styles.headerRow}>
        <div>
          <h1 className="page-title">Rider Dashboard</h1>
          <p className="page-subtitle">
            {rider?.name || user.name}
            {rider?.zone ? ` · Zone: ${rider.zone}` : ''}
            {rider?.vehicleType ? ` · ${rider.vehicleType}` : ''}
          </p>
        </div>

        <div className={styles.headerActions}>
          <span className={`status-pill ${isOnline ? 'status-paid' : 'status-pending'}`}>
            {isOnline ? 'Online · Available' : 'Offline'}
          </span>
          <button
            type="button"
            disabled={togglingOnline}
            onClick={handleToggleAvailability}
            className="btn btn-secondary btn-sm"
          >
            {togglingOnline ? 'Updating...' : isOnline ? 'Go Offline' : 'Go Online'}
          </button>
          <button type="button" onClick={loadDashboard} className="btn btn-secondary btn-sm">
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {stats && (
        <section className={styles.statsGrid} aria-label="Rider summary">
          <div className={styles.statCard}>
            <div className={styles.statLabel}>Nearby Tasks</div>
            <div className={styles.statValue}>{stats.availableCount}</div>
            <div className={styles.statSub}>Orders preparing near your zone</div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statLabel}>Active Deliveries</div>
            <div className={styles.statValue}>{stats.activeCount}</div>
            <div className={styles.statSub}>Assigned to you right now</div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statLabel}>Completed &amp; Earnings</div>
            <div className={styles.statValue}>{formatCurrency(stats.totalEarnings)}</div>
            <div className={styles.statSub}>
              {stats.completedCount} completed{' '}
              {stats.completedCount === 1 ? 'delivery' : 'deliveries'}
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statLabel}>Customer Rating</div>
            <div className={styles.statValue}>
              {stats.ratingCount > 0 ? `★ ${stats.ratingAvg}` : 'New'}
            </div>
            <div className={styles.statSub}>
              {stats.ratingCount} {stats.ratingCount === 1 ? 'rating' : 'ratings'} received
            </div>
          </div>
        </section>
      )}

      <div className={styles.tabs} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'available'}
          onClick={() => setActiveTab('available')}
          className={`${styles.tab} ${activeTab === 'available' ? styles.tabActive : ''}`}
        >
          Nearby Tasks ({availableTasks.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'active'}
          onClick={() => setActiveTab('active')}
          className={`${styles.tab} ${activeTab === 'active' ? styles.tabActive : ''}`}
        >
          Active Deliveries ({activeDeliveries.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'completed'}
          onClick={() => setActiveTab('completed')}
          className={`${styles.tab} ${activeTab === 'completed' ? styles.tabActive : ''}`}
        >
          Completed &amp; Ratings ({completedDeliveries.length})
        </button>
      </div>

      {activeTab === 'available' && (
        <section>
          {!isOnline ? (
            <div className="empty-state">
              <h3>You are currently Offline</h3>
              <p>Switch to Online to view and accept nearby preparing orders.</p>
              <button
                type="button"
                onClick={handleToggleAvailability}
                className="btn btn-primary"
              >
                Go Online
              </button>
            </div>
          ) : availableTasks.length === 0 ? (
            <div className="empty-state">
              <h3>No nearby tasks right now</h3>
              <p>
                When a restaurant starts preparing a paid order in your range, it will appear here
                automatically in real time.
              </p>
            </div>
          ) : (
            <div className={styles.taskList}>
              {availableTasks.map((order) => (
                <article key={order._id} className={styles.taskCard}>
                  <div className={styles.taskTop}>
                    <div>
                      <div className={styles.taskTitle}>
                        <span>{order.orderNumber}</span>
                        <span className="status-pill status-pending">Preparing · Ready Soon</span>
                        <span className="status-pill status-paid">
                          Fee: {formatCurrency(order.deliveryFee)}
                        </span>
                      </div>
                      <div className={styles.taskMeta}>
                        {rider?.distanceKm || 1.2} km away · Placed {formatDateTime(order.createdAt)}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busyId === order._id}
                      onClick={() => handleAcceptTask(order)}
                      className="btn btn-primary btn-sm"
                    >
                      {busyId === order._id ? 'Accepting...' : 'Accept Delivery Task'}
                    </button>
                  </div>

                  <div className={styles.routeGrid}>
                    <div className={styles.routeBox}>
                      <div className={styles.routeLabel}>Pickup From</div>
                      {(order.pickupLocations || []).map((loc) => (
                        <div key={loc.name} style={{ marginBottom: '4px' }}>
                          <strong>{loc.name}</strong>
                          <div className={styles.taskMeta}>{loc.address}</div>
                        </div>
                      ))}
                    </div>

                    <div className={styles.routeBox}>
                      <div className={styles.routeLabel}>Deliver To</div>
                      <strong>{order.deliveryAddress.fullName}</strong> ·{' '}
                      {order.deliveryAddress.phone}
                      <div className={styles.taskMeta}>
                        {order.deliveryAddress.street}, {order.deliveryAddress.city}
                      </div>
                    </div>
                  </div>

                  <div className={styles.itemsLine}>
                    Items: {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'active' && (
        <section>
          {activeDeliveries.length === 0 ? (
            <div className="empty-state">
              <h3>No active deliveries</h3>
              <p>Accept a nearby task or wait for a restaurant owner to assign you an order.</p>
            </div>
          ) : (
            <div className={styles.taskList}>
              {activeDeliveries.map((order) => {
                const isHandedOver = order.status === 'out_for_delivery';

                return (
                  <article key={order._id} className={styles.taskCard}>
                    <div className={styles.taskTop}>
                      <div>
                        <div className={styles.taskTitle}>
                          <span>{order.orderNumber}</span>
                          <span className={`status-pill status-${order.status}`}>
                            {formatOrderStatus(order.status)}
                          </span>
                          <span className="status-pill status-paid">
                            Payout: {formatCurrency(order.deliveryFee)}
                          </span>
                        </div>
                        <div className={styles.taskMeta}>
                          {isHandedOver
                            ? 'Food handed over by restaurant — deliver to the customer and confirm below.'
                            : 'Waiting for restaurant to finish preparing and hand over the food.'}
                        </div>
                      </div>

                      {isHandedOver ? (
                        <button
                          type="button"
                          disabled={busyId === order._id}
                          onClick={() => handleMarkDelivered(order)}
                          className="btn btn-primary btn-sm"
                        >
                          {busyId === order._id ? 'Completing...' : 'Mark as Delivered'}
                        </button>
                      ) : (
                        <span className="status-pill status-pending">Awaiting Handover</span>
                      )}
                    </div>

                    <div className={styles.routeGrid}>
                      <div className={styles.routeBox}>
                        <div className={styles.routeLabel}>Pickup From</div>
                        {(order.pickupLocations || []).map((loc) => (
                          <div key={loc.name} style={{ marginBottom: '4px' }}>
                            <strong>{loc.name}</strong>
                            <div className={styles.taskMeta}>{loc.address}</div>
                          </div>
                        ))}
                      </div>

                      <div className={styles.routeBox}>
                        <div className={styles.routeLabel}>Customer Drop-off</div>
                        <strong>{order.deliveryAddress.fullName}</strong> ·{' '}
                        {order.deliveryAddress.phone}
                        <div className={styles.taskMeta}>
                          {order.deliveryAddress.street}, {order.deliveryAddress.city}
                        </div>
                        {order.deliveryAddress.notes && (
                          <div className={styles.taskMeta}>Note: {order.deliveryAddress.notes}</div>
                        )}
                      </div>
                    </div>

                    <div className={styles.itemsLine}>
                      Items: {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'completed' && (
        <section>
          <div className="section-heading">
            <h2>Customer Feedback ({reviews.length})</h2>
          </div>

          {reviews.length === 0 ? (
            <div className="card" style={{ marginBottom: '28px' }}>
              <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                No rider ratings yet. Ratings left by customers after delivery appear here.
              </p>
            </div>
          ) : (
            <div style={{ marginBottom: '28px' }}>
              {reviews.map((rev) => (
                <article key={rev._id} className={styles.reviewCard}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '12px',
                      marginBottom: '4px',
                    }}
                  >
                    <strong>{rev.customerName}</strong>
                    <span className={styles.taskMeta}>{formatDateTime(rev.createdAt)}</span>
                  </div>
                  <div className={styles.stars} aria-label={`${rev.rating} out of 5 stars`}>
                    {'★'.repeat(rev.rating)}
                    {'☆'.repeat(5 - rev.rating)}
                  </div>
                  {rev.comment && (
                    <p style={{ margin: '6px 0 0', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                      {rev.comment}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}

          <div className="section-heading">
            <h2>Completed Deliveries ({completedDeliveries.length})</h2>
          </div>

          {completedDeliveries.length === 0 ? (
            <div className="empty-state">
              <h3>No completed deliveries yet</h3>
              <p>Your delivered orders will be recorded here.</p>
            </div>
          ) : (
            <div className={styles.taskList}>
              {completedDeliveries.map((order) => (
                <article key={order._id} className={styles.taskCard}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '12px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <div className={styles.taskTitle}>
                        <span>{order.orderNumber}</span>
                        <span className="status-pill status-delivered">Delivered</span>
                      </div>
                      <div className={styles.taskMeta}>
                        {order.deliveryAddress.fullName} ({order.deliveryAddress.street},{' '}
                        {order.deliveryAddress.city}) ·{' '}
                        {formatDateTime(order.deliveredAt || order.updatedAt)}
                      </div>
                    </div>
                    <strong>{formatCurrency(order.deliveryFee)}</strong>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
