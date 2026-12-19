'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useRealtimeEvents } from '@/lib/useRealtimeEvents';
import { useAuth } from '@/context/AuthContext';
import {
  formatCurrency,
  formatDateTime,
  formatOrderStatus,
  formatPaymentMethod,
} from '@/lib/format';
import styles from './admin.module.css';

const ORDER_STATUSES = ['pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered'];
const USER_ROLES = ['customer', 'restaurant_owner', 'rider', 'admin'];

const EMPTY_RESTAURANT = { name: '', cuisine: '', address: '', ownerId: '' };
const EMPTY_OFFER = {
  code: '',
  title: '',
  description: '',
  discountType: 'percentage',
  discountValue: '10',
  maxDiscount: '150',
  minOrderAmount: '250',
};

export default function AdminDashboardPage() {
  const { user, loading: authLoading, isAuthenticated } = useAuth();

  const [activeTab, setActiveTab] = useState('orders');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [orders, setOrders] = useState([]);
  const [offers, setOffers] = useState([]);
  const [payments, setPayments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');

  const [busyId, setBusyId] = useState(null);

  // Forms
  const [showRestaurantForm, setShowRestaurantForm] = useState(false);
  const [restaurantForm, setRestaurantForm] = useState(EMPTY_RESTAURANT);
  const [showOfferForm, setShowOfferForm] = useState(false);
  const [offerForm, setOfferForm] = useState(EMPTY_OFFER);
  const [saving, setSaving] = useState(false);

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/dashboard');
      setStats(res.stats || null);
      setUsers(res.users || []);
      setRestaurants(res.restaurants || []);
      setOrders(res.orders || []);
      setOffers(res.offers || []);
      setPayments(res.payments || []);
    } catch (err) {
      setError(err.message || 'Unable to load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated || user.role !== 'admin') {
      setLoading(false);
      return;
    }
    loadDashboard();
  }, [authLoading, isAuthenticated, user]);

  useRealtimeEvents({
    onOrderCreated: ({ order }) => {
      if (!order) return;
      setOrders((prev) => (prev.some((o) => o._id === order._id) ? prev : [order, ...prev]));
      setStats((prev) =>
        prev
          ? {
              ...prev,
              totalOrders: prev.totalOrders + 1,
              activeOrdersCount: prev.activeOrdersCount + 1,
            }
          : prev
      );
    },
    onOrderUpdated: ({ order }) => {
      if (!order) return;
      setOrders((prev) => prev.map((o) => (o._id === order._id ? order : o)));
    },
  });

  function flashNotice(message) {
    setNotice(message);
    setTimeout(() => {
      setNotice((curr) => (curr === message ? '' : curr));
    }, 3000);
  }

  async function handleOrderStatusChange(orderId, status) {
    setBusyId(orderId);
    setError('');
    try {
      const res = await api.patch(`/admin/orders/${orderId}/status`, { status });
      setOrders((prev) => prev.map((o) => (o._id === res.order._id ? res.order : o)));
      flashNotice(`Order ${res.order.orderNumber} set to ${formatOrderStatus(status)}.`);
    } catch (err) {
      setError(err.message || 'Failed to update order status.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateRestaurant(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await api.post('/admin/restaurants', restaurantForm);
      setRestaurants((prev) => [res.restaurant, ...prev]);
      setStats((prev) =>
        prev
          ? {
              ...prev,
              totalRestaurants: prev.totalRestaurants + 1,
              openRestaurantsCount: prev.openRestaurantsCount + 1,
            }
          : prev
      );
      setRestaurantForm(EMPTY_RESTAURANT);
      setShowRestaurantForm(false);
      flashNotice(`Restaurant "${res.restaurant.name}" added.`);
    } catch (err) {
      setError(err.message || 'Failed to create restaurant.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleRestaurant(restaurant) {
    setBusyId(restaurant._id);
    setError('');
    try {
      const res = await api.patch(`/admin/restaurants/${restaurant._id}`, {
        isOpen: !restaurant.isOpen,
      });
      setRestaurants((prev) =>
        prev.map((r) => (r._id === restaurant._id ? { ...r, isOpen: res.restaurant.isOpen } : r))
      );
      flashNotice(
        `${restaurant.name} marked ${res.restaurant.isOpen ? 'Open' : 'Closed'}.`
      );
    } catch (err) {
      setError(err.message || 'Failed to update restaurant.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateOffer(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await api.post('/admin/offers', {
        ...offerForm,
        discountValue: Number(offerForm.discountValue),
        maxDiscount: Number(offerForm.maxDiscount),
        minOrderAmount: Number(offerForm.minOrderAmount),
      });
      setOffers((prev) => [res.offer, ...prev]);
      setStats((prev) =>
        prev
          ? {
              ...prev,
              totalOffers: prev.totalOffers + 1,
              activeOffersCount: prev.activeOffersCount + 1,
            }
          : prev
      );
      setOfferForm(EMPTY_OFFER);
      setShowOfferForm(false);
      flashNotice(`Promo code ${res.offer.code} created.`);
    } catch (err) {
      setError(err.message || 'Failed to create promo offer.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleOffer(offer) {
    setBusyId(offer._id);
    setError('');
    try {
      const res = await api.patch(`/admin/offers/${offer._id}`, { isActive: !offer.isActive });
      setOffers((prev) => prev.map((o) => (o._id === offer._id ? res.offer : o)));
      flashNotice(`Promo ${offer.code} ${res.offer.isActive ? 'activated' : 'paused'}.`);
    } catch (err) {
      setError(err.message || 'Failed to update offer.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteOffer(offer) {
    setBusyId(offer._id);
    setError('');
    try {
      await api.delete(`/admin/offers/${offer._id}`);
      setOffers((prev) => prev.filter((o) => o._id !== offer._id));
      flashNotice(`Promo ${offer.code} deleted.`);
    } catch (err) {
      setError(err.message || 'Failed to delete offer.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleUserRoleChange(targetUser, role) {
    setBusyId(targetUser._id);
    setError('');
    try {
      const res = await api.patch(`/admin/users/${targetUser._id}/role`, { role });
      setUsers((prev) => prev.map((u) => (u._id === targetUser._id ? res.user : u)));
      flashNotice(`Updated ${targetUser.name} to ${role.replace('_', ' ')}.`);
    } catch (err) {
      setError(err.message || 'Failed to update user role.');
    } finally {
      setBusyId(null);
    }
  }

  if (authLoading || loading) {
    return <p className="page-subtitle">Loading Admin Dashboard...</p>;
  }

  if (!isAuthenticated) {
    return (
      <div className="empty-state">
        <h3>Sign in required</h3>
        <p>Log in with the Admin demo account to access platform administration.</p>
        <Link href="/login" className="btn btn-primary">
          Go to Login
        </Link>
      </div>
    );
  }

  if (user.role !== 'admin') {
    return (
      <div className="empty-state">
        <h3>Admin access required</h3>
        <p>
          You are signed in as <strong>{user.role.replace('_', ' ')}</strong>. Switch to the Admin
          account to access this dashboard.
        </p>
        <Link href="/login" className="btn btn-primary">
          Switch Account
        </Link>
      </div>
    );
  }

  const filteredOrders =
    orderStatusFilter === 'all'
      ? orders
      : orders.filter((o) => o.status === orderStatusFilter);

  const owners = users.filter((u) => u.role === 'restaurant_owner' || u.role === 'admin');

  return (
    <div>
      <div className={styles.headerRow}>
        <div>
          <h1 className="page-title">Admin Dashboard</h1>
          <p className="page-subtitle">
            Platform oversight for orders, partner restaurants, promo codes, users, and payments.
          </p>
        </div>

        <button type="button" onClick={loadDashboard} className="btn btn-secondary btn-sm">
          Refresh
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {stats && (
        <section className={styles.statsGrid} aria-label="Platform metrics">
          <div className={styles.statCard}>
            <div className={styles.statLabel}>Platform Revenue</div>
            <div className={styles.statValue}>{formatCurrency(stats.totalRevenue)}</div>
            <div className={styles.statSub}>{stats.totalPayments} payment records</div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statLabel}>Orders</div>
            <div className={styles.statValue}>{stats.totalOrders}</div>
            <div className={styles.statSub}>{stats.activeOrdersCount} active in progress</div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statLabel}>Users</div>
            <div className={styles.statValue}>{stats.totalUsers}</div>
            <div className={styles.statSub}>
              {stats.roleCounts?.customer || 0} customers · {stats.roleCounts?.restaurant_owner || 0}{' '}
              owners · {stats.roleCounts?.rider || 0} riders
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statLabel}>Kitchens &amp; Promos</div>
            <div className={styles.statValue}>
              {stats.openRestaurantsCount}/{stats.totalRestaurants} Open
            </div>
            <div className={styles.statSub}>
              {stats.activeOffersCount} active promos · {stats.outOfStockCount} dishes out of stock
            </div>
          </div>
        </section>
      )}

      <div className={styles.tabs} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'orders'}
          onClick={() => setActiveTab('orders')}
          className={`${styles.tab} ${activeTab === 'orders' ? styles.tabActive : ''}`}
        >
          Orders ({orders.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'restaurants'}
          onClick={() => setActiveTab('restaurants')}
          className={`${styles.tab} ${activeTab === 'restaurants' ? styles.tabActive : ''}`}
        >
          Restaurants ({restaurants.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'offers'}
          onClick={() => setActiveTab('offers')}
          className={`${styles.tab} ${activeTab === 'offers' ? styles.tabActive : ''}`}
        >
          Promo Offers ({offers.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'users'}
          onClick={() => setActiveTab('users')}
          className={`${styles.tab} ${activeTab === 'users' ? styles.tabActive : ''}`}
        >
          Users ({users.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'payments'}
          onClick={() => setActiveTab('payments')}
          className={`${styles.tab} ${activeTab === 'payments' ? styles.tabActive : ''}`}
        >
          Payments ({payments.length})
        </button>
      </div>

      {activeTab === 'orders' && (
        <section>
          <div className={styles.sectionBar}>
            <span className={styles.rowMeta}>
              Showing {filteredOrders.length} of {orders.length} platform orders
            </span>
            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className={`select ${styles.inlineSelect}`}
              aria-label="Filter orders by status"
            >
              <option value="all">All Statuses</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {formatOrderStatus(s)}
                </option>
              ))}
            </select>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="empty-state">
              <h3>No orders found</h3>
              <p>Try selecting another status filter.</p>
            </div>
          ) : (
            <div className={styles.list}>
              {filteredOrders.map((order) => (
                <article key={order._id} className={styles.rowCard}>
                  <div className={styles.rowMain}>
                    <div className={styles.rowTitle}>
                      <span>{order.orderNumber}</span>
                      <span className={`status-pill status-${order.status}`}>
                        {formatOrderStatus(order.status)}
                      </span>
                      <span className={`status-pill status-${order.paymentStatus}`}>
                        Payment: {order.paymentStatus}
                      </span>
                      <span>{formatCurrency(order.totalAmount)}</span>
                    </div>
                    <div className={styles.rowMeta}>
                      {order.deliveryAddress?.fullName} ({order.deliveryAddress?.city}) ·{' '}
                      {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')} ·{' '}
                      {formatDateTime(order.createdAt)}
                    </div>
                  </div>

                  <div className={styles.rowActions}>
                    <select
                      value={order.status}
                      disabled={busyId === order._id}
                      onChange={(e) => handleOrderStatusChange(order._id, e.target.value)}
                      className={`select ${styles.inlineSelect}`}
                      aria-label={`Update status for ${order.orderNumber}`}
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {formatOrderStatus(s)}
                        </option>
                      ))}
                    </select>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'restaurants' && (
        <section>
          <div className={styles.sectionBar}>
            <span className={styles.rowMeta}>Manage partner kitchens and open/closed state</span>
            <button
              type="button"
              onClick={() => setShowRestaurantForm((v) => !v)}
              className="btn btn-primary btn-sm"
            >
              {showRestaurantForm ? 'Close Form' : '+ Add Restaurant'}
            </button>
          </div>

          {showRestaurantForm && (
            <form onSubmit={handleCreateRestaurant} className={styles.formCard}>
              <h2 style={{ margin: '0 0 16px', fontSize: '1.05rem', fontWeight: 600 }}>
                Add Partner Restaurant
              </h2>
              <div className={styles.formGrid}>
                <div className="field">
                  <label htmlFor="rest-name">Restaurant Name</label>
                  <input
                    id="rest-name"
                    type="text"
                    required
                    value={restaurantForm.name}
                    onChange={(e) => setRestaurantForm({ ...restaurantForm, name: e.target.value })}
                    placeholder="e.g. Ember Grill House"
                    className="input"
                  />
                </div>
                <div className="field">
                  <label htmlFor="rest-cuisine">Cuisine</label>
                  <input
                    id="rest-cuisine"
                    type="text"
                    value={restaurantForm.cuisine}
                    onChange={(e) =>
                      setRestaurantForm({ ...restaurantForm, cuisine: e.target.value })
                    }
                    placeholder="e.g. Mediterranean & Grill"
                    className="input"
                  />
                </div>
              </div>
              <div className={styles.formGrid}>
                <div className="field">
                  <label htmlFor="rest-address">Address</label>
                  <input
                    id="rest-address"
                    type="text"
                    required
                    value={restaurantForm.address}
                    onChange={(e) =>
                      setRestaurantForm({ ...restaurantForm, address: e.target.value })
                    }
                    placeholder="Road 12, Banani, Dhaka"
                    className="input"
                  />
                </div>
                <div className="field">
                  <label htmlFor="rest-owner">Assign Owner</label>
                  <select
                    id="rest-owner"
                    value={restaurantForm.ownerId}
                    onChange={(e) =>
                      setRestaurantForm({ ...restaurantForm, ownerId: e.target.value })
                    }
                    className="select"
                  >
                    {owners.map((o) => (
                      <option key={o._id} value={o._id}>
                        {o.name} ({o.email})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button type="submit" disabled={saving} className="btn btn-primary btn-sm">
                {saving ? 'Adding...' : 'Create Restaurant'}
              </button>
            </form>
          )}

          <div className={styles.list}>
            {restaurants.map((rest) => (
              <div key={rest._id} className={styles.rowCard}>
                <div className={styles.rowMain}>
                  <div className={styles.rowTitle}>
                    <span>{rest.name}</span>
                    <span className={`status-pill ${rest.isOpen ? 'status-paid' : 'status-failed'}`}>
                      {rest.isOpen ? 'Open' : 'Closed'}
                    </span>
                  </div>
                  <div className={styles.rowMeta}>
                    {rest.cuisine} · {rest.address} · Owner: {rest.ownerName} · {rest.dishCount}{' '}
                    {rest.dishCount === 1 ? 'dish' : 'dishes'}
                  </div>
                </div>

                <div className={styles.rowActions}>
                  <button
                    type="button"
                    disabled={busyId === rest._id}
                    onClick={() => handleToggleRestaurant(rest)}
                    className="btn btn-secondary btn-sm"
                  >
                    {rest.isOpen ? 'Mark Closed' : 'Mark Open'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'offers' && (
        <section>
          <div className={styles.sectionBar}>
            <span className={styles.rowMeta}>
              Active promo codes appear on the storefront banner and work at checkout
            </span>
            <button
              type="button"
              onClick={() => setShowOfferForm((v) => !v)}
              className="btn btn-primary btn-sm"
            >
              {showOfferForm ? 'Close Form' : '+ Create Promo'}
            </button>
          </div>

          {showOfferForm && (
            <form onSubmit={handleCreateOffer} className={styles.formCard}>
              <h2 style={{ margin: '0 0 16px', fontSize: '1.05rem', fontWeight: 600 }}>
                Create Promo Offer
              </h2>
              <div className={styles.formGrid}>
                <div className="field">
                  <label htmlFor="offer-code">Promo Code</label>
                  <input
                    id="offer-code"
                    type="text"
                    required
                    value={offerForm.code}
                    onChange={(e) =>
                      setOfferForm({ ...offerForm, code: e.target.value.toUpperCase() })
                    }
                    placeholder="e.g. SAVE20"
                    className="input"
                  />
                </div>
                <div className="field">
                  <label htmlFor="offer-title">Title</label>
                  <input
                    id="offer-title"
                    type="text"
                    required
                    value={offerForm.title}
                    onChange={(e) => setOfferForm({ ...offerForm, title: e.target.value })}
                    placeholder="e.g. 20% off weekend orders"
                    className="input"
                  />
                </div>
              </div>
              <div className={styles.formGridThree}>
                <div className="field">
                  <label htmlFor="offer-type">Discount Type</label>
                  <select
                    id="offer-type"
                    value={offerForm.discountType}
                    onChange={(e) => setOfferForm({ ...offerForm, discountType: e.target.value })}
                    className="select"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="flat">Flat Amount (৳)</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="offer-val">
                    Value ({offerForm.discountType === 'percentage' ? '%' : '৳'})
                  </label>
                  <input
                    id="offer-val"
                    type="number"
                    min="1"
                    required
                    value={offerForm.discountValue}
                    onChange={(e) => setOfferForm({ ...offerForm, discountValue: e.target.value })}
                    className="input"
                  />
                </div>
                <div className="field">
                  <label htmlFor="offer-min">Min Order (৳)</label>
                  <input
                    id="offer-min"
                    type="number"
                    min="0"
                    value={offerForm.minOrderAmount}
                    onChange={(e) => setOfferForm({ ...offerForm, minOrderAmount: e.target.value })}
                    className="input"
                  />
                </div>
              </div>
              <div className={styles.formGrid}>
                <div className="field">
                  <label htmlFor="offer-max">Max Discount Cap (৳)</label>
                  <input
                    id="offer-max"
                    type="number"
                    min="1"
                    value={offerForm.maxDiscount}
                    onChange={(e) => setOfferForm({ ...offerForm, maxDiscount: e.target.value })}
                    className="input"
                  />
                </div>
                <div className="field">
                  <label htmlFor="offer-desc">Description</label>
                  <input
                    id="offer-desc"
                    type="text"
                    value={offerForm.description}
                    onChange={(e) => setOfferForm({ ...offerForm, description: e.target.value })}
                    placeholder="Short customer-facing description"
                    className="input"
                  />
                </div>
              </div>
              <button type="submit" disabled={saving} className="btn btn-primary btn-sm">
                {saving ? 'Creating...' : 'Create Promo Code'}
              </button>
            </form>
          )}

          <div className={styles.list}>
            {offers.map((offer) => (
              <div key={offer._id} className={styles.rowCard}>
                <div className={styles.rowMain}>
                  <div className={styles.rowTitle}>
                    <span className={styles.promoCode}>{offer.code}</span>
                    <span>{offer.title}</span>
                    <span
                      className={`status-pill ${offer.isActive ? 'status-paid' : 'status-pending'}`}
                    >
                      {offer.isActive ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  <div className={styles.rowMeta}>
                    {offer.discountType === 'percentage'
                      ? `${offer.discountValue}% off (up to ${formatCurrency(offer.maxDiscount)})`
                      : `Flat ${formatCurrency(offer.discountValue)} off`}{' '}
                    · Min order {formatCurrency(offer.minOrderAmount)}
                    {offer.description ? ` · ${offer.description}` : ''}
                  </div>
                </div>

                <div className={styles.rowActions}>
                  <button
                    type="button"
                    disabled={busyId === offer._id}
                    onClick={() => handleToggleOffer(offer)}
                    className="btn btn-secondary btn-sm"
                  >
                    {offer.isActive ? 'Pause' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === offer._id}
                    onClick={() => handleDeleteOffer(offer)}
                    className="btn btn-danger btn-sm"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'users' && (
        <section>
          <div className={styles.list}>
            {users.map((account) => {
              const isSelf = account._id === user._id;
              return (
                <div key={account._id} className={styles.rowCard}>
                  <div className={styles.rowMain}>
                    <div className={styles.rowTitle}>
                      <span>{account.name}</span>
                      <span className="status-pill">{account.role.replace('_', ' ')}</span>
                      {isSelf && <span className={styles.rowMeta}>(You)</span>}
                    </div>
                    <div className={styles.rowMeta}>
                      {account.email}
                      {account.phone ? ` · ${account.phone}` : ''} · Joined{' '}
                      {formatDateTime(account.createdAt)}
                    </div>
                  </div>

                  <div className={styles.rowActions}>
                    <select
                      value={account.role}
                      disabled={isSelf || busyId === account._id}
                      onChange={(e) => handleUserRoleChange(account, e.target.value)}
                      className={`select ${styles.inlineSelect}`}
                      aria-label={`Role for ${account.email}`}
                    >
                      {USER_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r.replace('_', ' ')}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {activeTab === 'payments' && (
        <section>
          {payments.length === 0 ? (
            <div className="empty-state">
              <h3>No payment transactions yet</h3>
              <p>Completed and failed demo payment attempts will be logged here.</p>
            </div>
          ) : (
            <div className={styles.list}>
              {payments.map((payment) => (
                <div key={payment._id} className={styles.rowCard}>
                  <div className={styles.rowMain}>
                    <div className={styles.rowTitle}>
                      <code>{payment.transactionRef}</code>
                      <span className={`status-pill status-${payment.status}`}>
                        {payment.status}
                      </span>
                      <span>{formatCurrency(payment.amount)}</span>
                    </div>
                    <div className={styles.rowMeta}>
                      Order {payment.orderNumber} · {payment.customerName} ·{' '}
                      {formatPaymentMethod(payment.method)} · Provider: {payment.provider} ·{' '}
                      {formatDateTime(payment.createdAt)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
