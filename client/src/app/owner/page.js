'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Flag, MapPin, Plus, RefreshCw, Star } from 'lucide-react';
import { api } from '@/lib/api';
import { useRealtimeEvents } from '@/lib/useRealtimeEvents';
import { useAuth } from '@/context/AuthContext';
import PromoManager from '@/components/PromoManager';
import ReportIssueModal from '@/components/ReportIssueModal';
import { buildGoogleMapsDirectionsUrl } from '@/lib/geo';
import { formatCurrency, formatDateTime, formatOrderStatus } from '@/lib/format';
import styles from './owner.module.css';

const CATEGORIES = ['Burgers', 'Pizza', 'Rice & Bowls', 'Desserts', 'Drinks'];

const EMPTY_FORM = {
  restaurantId: '',
  name: '',
  category: 'Burgers',
  price: '',
  stock: '5',
  prepTimeMinutes: '15',
  image: '',
  description: '',
};

export default function OwnerDashboardPage() {
  const { user, loading: authLoading, isAuthenticated } = useAuth();

  const [activeTab, setActiveTab] = useState('orders');
  const [restaurants, setRestaurants] = useState([]);
  const [stats, setStats] = useState(null);
  const [foods, setFoods] = useState([]);
  const [orders, setOrders] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [availableRiders, setAvailableRiders] = useState([]);
  const [offers, setOffers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Menu filters
  const [search, setSearch] = useState('');
  const [restaurantFilter, setRestaurantFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');

  // Stock & rider assignment drafts
  const [stockDrafts, setStockDrafts] = useState({});
  const [selectedRiderByOrder, setSelectedRiderByOrder] = useState({});
  const [busyFoodId, setBusyFoodId] = useState(null);
  const [busyOrderId, setBusyOrderId] = useState(null);

  // Add / Edit dish form
  const [showForm, setShowForm] = useState(false);
  const [editingFoodId, setEditingFoodId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [savingForm, setSavingForm] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/owner/dashboard');
      setRestaurants(res.restaurants || []);
      setStats(res.stats || null);
      setFoods(res.foods || []);
      setOrders(res.orders || []);
      setReviews(res.reviews || []);
      setAvailableRiders(res.availableRiders || []);
      setOffers(res.offers || []);

      const drafts = {};
      (res.foods || []).forEach((f) => {
        drafts[f._id] = String(f.stock ?? 0);
      });
      setStockDrafts(drafts);

      if ((res.restaurants || []).length > 0) {
        setFormData((prev) =>
          prev.restaurantId ? prev : { ...prev, restaurantId: res.restaurants[0]._id }
        );
      }
    } catch (err) {
      setError(err.message || 'Unable to load owner dashboard.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated || (user.role !== 'restaurant_owner' && user.role !== 'admin')) {
      setLoading(false);
      return;
    }
    loadDashboard();
  }, [authLoading, isAuthenticated, user]);

  useRealtimeEvents({
    onStockUpdate: ({ updates = [] }) => {
      const map = new Map(updates.map((u) => [u._id, u]));
      setFoods((prev) => {
        const nextFoods = prev.map((f) => (map.has(f._id) ? { ...f, ...map.get(f._id) } : f));
        setOrders((currOrders) => {
          recomputeStats(nextFoods, currOrders);
          return currOrders;
        });
        return nextFoods;
      });
      setStockDrafts((prev) => {
        const next = { ...prev };
        updates.forEach((u) => {
          if (typeof u.stock === 'number') {
            next[u._id] = String(u.stock);
          }
        });
        return next;
      });
    },
    onOrderCreated: ({ order }) => {
      if (!order || order.paymentStatus !== 'paid') return;
      loadDashboard();
    },
    onOrderUpdated: ({ order }) => {
      if (!order || order.paymentStatus !== 'paid') return;
      setOrders((prev) => {
        const exists = prev.some((o) => o._id === order._id);
        const nextOrders = exists
          ? prev.map((o) => (o._id === order._id ? order : o))
          : [order, ...prev];
        setFoods((currFoods) => {
          recomputeStats(currFoods, nextOrders);
          return currFoods;
        });
        return nextOrders;
      });
    },
    onRiderUpdated: () => {
      if (isAuthenticated && (user?.role === 'restaurant_owner' || user?.role === 'admin')) {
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

  function recomputeStats(nextFoods, nextOrders) {
    setStats((prev) => ({
      ...(prev || {}),
      totalItems: nextFoods.length,
      outOfStockCount: nextFoods.filter((f) => (Number(f.stock) || 0) <= 0 || !f.isAvailable)
        .length,
      lowStockCount: nextFoods.filter((f) => f.stock > 0 && f.stock <= 3).length,
      totalOrders: nextOrders.length,
      activeOrdersCount: nextOrders.filter((o) => o.status !== 'delivered').length,
      totalRevenue: nextOrders
        .filter((o) => o.paymentStatus === 'paid' || o.status === 'delivered')
        .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0),
    }));
  }

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (JPG, PNG, WebP, or GIF).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be 5 MB or smaller.');
      return;
    }

    setUploadingImage(true);
    setError('');

    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Failed to read selected file.'));
        reader.readAsDataURL(file);
      });

      const res = await api.post('/owner/upload', {
        filename: file.name,
        dataUrl,
      });

      setFormData((prev) => ({ ...prev, image: res.imageUrl }));
      flashNotice('Dish photo uploaded.');
    } catch (err) {
      setError(err.message || 'Failed to upload dish photo.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  }

  async function handleUpdateStock(food, nextStockValue) {
    const parsed = Math.max(0, parseInt(nextStockValue, 10) || 0);
    setBusyFoodId(food._id);
    setError('');
    try {
      const res = await api.patch(`/owner/foods/${food._id}`, { stock: parsed });
      const updated = res.food;
      const nextFoods = foods.map((f) => (f._id === updated._id ? updated : f));
      setFoods(nextFoods);
      setStockDrafts((prev) => ({ ...prev, [updated._id]: String(updated.stock) }));
      recomputeStats(nextFoods, orders);
      flashNotice(
        updated.stock === 0
          ? `${updated.name} marked as Stock Out.`
          : `${updated.name} stock updated to ${updated.stock}.`
      );
    } catch (err) {
      setError(err.message || 'Failed to update stock.');
    } finally {
      setBusyFoodId(null);
    }
  }

  function openCreateForm() {
    setEditingFoodId(null);
    setFormData({
      ...EMPTY_FORM,
      restaurantId: restaurants[0]?._id || '',
    });
    setShowForm(true);
    setActiveTab('menu');
  }

  function openEditForm(food) {
    setEditingFoodId(food._id);
    setFormData({
      restaurantId: food.restaurantId,
      name: food.name,
      category: food.category,
      price: String(food.price),
      stock: String(food.stock ?? 0),
      prepTimeMinutes: String(food.prepTimeMinutes || 15),
      image: food.image || '',
      description: food.description || '',
    });
    setShowForm(true);
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    setSavingForm(true);
    setError('');

    const payload = {
      restaurantId: formData.restaurantId,
      name: formData.name,
      category: formData.category,
      price: Number(formData.price),
      stock: parseInt(formData.stock, 10),
      prepTimeMinutes: parseInt(formData.prepTimeMinutes, 10) || 15,
      image: formData.image,
      description: formData.description,
    };

    try {
      if (editingFoodId) {
        const res = await api.patch(`/owner/foods/${editingFoodId}`, payload);
        const nextFoods = foods.map((f) => (f._id === res.food._id ? res.food : f));
        setFoods(nextFoods);
        setStockDrafts((prev) => ({ ...prev, [res.food._id]: String(res.food.stock) }));
        recomputeStats(nextFoods, orders);
        flashNotice(`Updated "${res.food.name}".`);
      } else {
        const res = await api.post('/owner/foods', payload);
        const nextFoods = [res.food, ...foods];
        setFoods(nextFoods);
        setStockDrafts((prev) => ({ ...prev, [res.food._id]: String(res.food.stock) }));
        recomputeStats(nextFoods, orders);
        flashNotice(`Added "${res.food.name}" to menu.`);
      }
      setShowForm(false);
      setEditingFoodId(null);
    } catch (err) {
      setError(err.message || 'Could not save dish.');
    } finally {
      setSavingForm(false);
    }
  }

  async function handleDeleteFood(food) {
    setBusyFoodId(food._id);
    setError('');
    try {
      await api.delete(`/owner/foods/${food._id}`);
      const nextFoods = foods.filter((f) => f._id !== food._id);
      setFoods(nextFoods);
      recomputeStats(nextFoods, orders);
      flashNotice(`Removed "${food.name}" from menu.`);
    } catch (err) {
      setError(err.message || 'Could not delete dish.');
    } finally {
      setBusyFoodId(null);
    }
  }

  async function handleOrderStatusUpdate(orderId, nextStatus) {
    setBusyOrderId(orderId);
    setError('');
    try {
      const res = await api.patch(`/owner/orders/${orderId}/status`, { status: nextStatus });
      const nextOrders = orders.map((o) => (o._id === res.order._id ? res.order : o));
      setOrders(nextOrders);
      recomputeStats(foods, nextOrders);
      flashNotice(`Order ${res.order.orderNumber} updated to ${formatOrderStatus(nextStatus)}.`);
    } catch (err) {
      setError(err.message || 'Failed to update order status.');
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleAssignRider(orderId) {
    const riderId = selectedRiderByOrder[orderId] || availableRiders[0]?._id;
    if (!riderId) {
      setError('No available riders online right now.');
      return;
    }
    setBusyOrderId(orderId);
    setError('');
    try {
      const res = await api.patch(`/owner/orders/${orderId}/assign-rider`, { riderId });
      setOrders((prev) => prev.map((o) => (o._id === res.order._id ? res.order : o)));
      flashNotice(`Assigned rider ${res.order.riderName} to order ${res.order.orderNumber}.`);
    } catch (err) {
      setError(err.message || 'Failed to assign rider.');
    } finally {
      setBusyOrderId(null);
    }
  }

  if (authLoading || loading) {
    return <p className="page-subtitle">Loading Restaurant Owner Dashboard...</p>;
  }

  if (!isAuthenticated) {
    return (
      <div className="empty-state">
        <h3>Sign in required</h3>
        <p>Log in with a restaurant owner account to manage menu stock, promos, and incoming orders.</p>
        <Link href="/login" className="btn btn-primary">
          Go to Login
        </Link>
      </div>
    );
  }

  if (user.role !== 'restaurant_owner' && user.role !== 'admin') {
    return (
      <div className="empty-state">
        <h3>Access restricted</h3>
        <p>
          You are signed in as <strong>{user.role.replace('_', ' ')}</strong>. Switch to the
          Restaurant Owner demo account to access this dashboard.
        </p>
        <Link href="/login" className="btn btn-primary">
          Switch Account
        </Link>
      </div>
    );
  }

  const filteredFoods = foods.filter((food) => {
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (
        !food.name.toLowerCase().includes(q) &&
        !food.category.toLowerCase().includes(q) &&
        !food.restaurantName.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    if (restaurantFilter !== 'all' && food.restaurantId !== restaurantFilter) {
      return false;
    }
    const stock = Number(food.stock) || 0;
    if (stockFilter === 'out' && stock > 0) return false;
    if (stockFilter === 'low' && (stock <= 0 || stock > 3)) return false;
    if (stockFilter === 'in' && stock <= 0) return false;
    return true;
  });

  return (
    <div>
      <div className={styles.headerRow}>
        <div>
          <h1 className="page-title">Restaurant Owner Dashboard</h1>
          <p className="page-subtitle">
            Signed in as {user.name} · Managing {restaurants.length}{' '}
            {restaurants.length === 1 ? 'kitchen' : 'kitchens'} · {availableRiders.length} nearby{' '}
            {availableRiders.length === 1 ? 'rider' : 'riders'} online
          </p>
        </div>

        <div className={styles.headerActions}>
          <button type="button" onClick={loadDashboard} className="btn btn-secondary btn-sm">
            Refresh
          </button>
          <button type="button" onClick={openCreateForm} className="btn btn-primary btn-sm">
            + Add Dish
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {stats && (
        <section className={styles.statsGrid} aria-label="Dashboard summary">
          <div className={styles.statCard}>
            <div className={styles.statLabel}>Paid Orders</div>
            <div className={styles.statValue}>{stats.activeOrdersCount} Active</div>
            <div className={styles.statSub}>{stats.totalOrders} total paid orders</div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statLabel}>Menu &amp; Stock</div>
            <div className={styles.statValue}>{stats.totalItems} Dishes</div>
            <div className={styles.statSub}>
              {stats.outOfStockCount} Stock Out · {stats.lowStockCount} low stock
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statLabel}>Nearby Riders</div>
            <div className={styles.statValue}>{availableRiders.length} Online</div>
            <div className={styles.statSub}>Available for order pickup</div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statLabel}>Revenue</div>
            <div className={styles.statValue}>{formatCurrency(stats.totalRevenue)}</div>
            <div className={styles.statSub}>Paid &amp; delivered orders</div>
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
          Incoming Orders ({orders.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'menu'}
          onClick={() => setActiveTab('menu')}
          className={`${styles.tab} ${activeTab === 'menu' ? styles.tabActive : ''}`}
        >
          Menu &amp; Stock ({foods.length})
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
          aria-selected={activeTab === 'reviews'}
          onClick={() => setActiveTab('reviews')}
          className={`${styles.tab} ${activeTab === 'reviews' ? styles.tabActive : ''}`}
        >
          Reviews ({reviews.length})
        </button>
      </div>

      {activeTab === 'orders' && (
        <section>
          <p style={{ margin: '0 0 16px', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            Only successfully paid customer orders appear here. Accept → Start Preparing (notifies
            nearby riders) → Assign or wait for a Rider → Hand Over to Rider. Delivery completion
            updates automatically when the rider delivers.
          </p>

          {orders.length === 0 ? (
            <div className="empty-state">
              <h3>No paid orders yet</h3>
              <p>Once a customer completes payment, their order will appear here immediately.</p>
            </div>
          ) : (
            orders.map((order) => {
              const isBusy = busyOrderId === order._id;
              const selectedRiderId =
                selectedRiderByOrder[order._id] || availableRiders[0]?._id || '';

              return (
                <article key={order._id} className={styles.orderCard}>
                  <div className={styles.orderTop}>
                    <div>
                      <div className={styles.orderTitle}>
                        <span className={styles.orderNum}>{order.orderNumber}</span>
                        <span className={`status-pill status-${order.status}`}>
                          {formatOrderStatus(order.status)}
                        </span>
                        <span className="status-pill status-paid">Paid</span>
                      </div>
                      <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                        Placed {formatDateTime(order.createdAt)} · Total{' '}
                        <strong>{formatCurrency(order.totalAmount)}</strong>
                      </div>
                    </div>

                    <div className={styles.orderActions}>
                      {order.status === 'pending' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleOrderStatusUpdate(order._id, 'confirmed')}
                          className="btn btn-primary btn-sm"
                        >
                          {isBusy ? 'Updating...' : 'Accept Order'}
                        </button>
                      )}

                      {order.status === 'confirmed' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleOrderStatusUpdate(order._id, 'preparing')}
                          className="btn btn-primary btn-sm"
                        >
                          {isBusy ? 'Updating...' : 'Start Preparing'}
                        </button>
                      )}

                      {order.status === 'preparing' && order.riderId && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleOrderStatusUpdate(order._id, 'out_for_delivery')}
                          className="btn btn-primary btn-sm"
                        >
                          {isBusy ? 'Updating...' : 'Hand Over to Rider'}
                        </button>
                      )}

                      {order.status === 'out_for_delivery' && (
                        <span className="status-pill status-pending">
                          With Rider ({order.riderName})
                        </span>
                      )}

                      {order.status === 'delivered' && (
                        <span className="status-pill status-delivered">
                          Delivered{order.riderName ? ` by ${order.riderName}` : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className={styles.orderBody}>
                    <div className={styles.orderItems}>
                      <strong>Items</strong>
                      {order.items.map((item) => (
                        <div key={item.foodId}>
                          {item.quantity}× {item.name}{' '}
                          <span style={{ color: 'var(--text-muted)' }}>
                            ({formatCurrency(item.price * item.quantity)})
                          </span>
                        </div>
                      ))}
                    </div>

                    <div>
                      <strong>Delivery Details</strong>
                      <div style={{ marginTop: '6px' }}>
                        {order.deliveryAddress.fullName} · {order.deliveryAddress.phone}
                      </div>
                      <div style={{ color: 'var(--text-muted)' }}>
                        {order.deliveryAddress.street}, {order.deliveryAddress.city}
                      </div>
                      {order.deliveryAddress.notes && (
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                          Note: {order.deliveryAddress.notes}
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                        {order.deliveryAddress.lat && order.deliveryAddress.lng && (
                          <a
                            href={buildGoogleMapsDirectionsUrl(null, order.deliveryAddress)}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-secondary btn-sm"
                          >
                            <MapPin size={13} /> Customer GPS Pin <ExternalLink size={12} />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setReportTarget({
                              orderId: order._id,
                              orderNumber: order.orderNumber,
                              targetType: 'customer',
                              targetId: order.customerId,
                              targetName: order.deliveryAddress.fullName,
                            })
                          }
                          className="btn btn-danger btn-sm"
                        >
                          <Flag size={13} /> Report Customer
                        </button>
                      </div>
                    </div>
                  </div>

                  {order.status === 'preparing' && (
                    <div
                      style={{
                        marginTop: '16px',
                        paddingTop: '14px',
                        borderTop: '1px solid var(--border)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        flexWrap: 'wrap',
                      }}
                    >
                      {order.riderId ? (
                        <div style={{ fontSize: '0.88rem' }}>
                          <strong>Assigned Rider:</strong> {order.riderName} ({order.riderPhone}) —
                          ready for handover.
                        </div>
                      ) : (
                        <>
                          <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                            Broadcasted to nearby available riders — or assign one directly:
                          </div>
                          {availableRiders.length > 0 ? (
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                              <select
                                value={selectedRiderId}
                                onChange={(e) =>
                                  setSelectedRiderByOrder((prev) => ({
                                    ...prev,
                                    [order._id]: e.target.value,
                                  }))
                                }
                                className="select"
                                style={{ width: 'auto', padding: '6px 10px', fontSize: '0.84rem' }}
                                aria-label="Select rider to assign"
                              >
                                {availableRiders.map((r) => (
                                  <option key={r._id} value={r._id}>
                                    {r.name} ({r.distanceKm || 1.5} km · ★ {r.ratingAvg || 'New'})
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleAssignRider(order._id)}
                                className="btn btn-secondary btn-sm"
                              >
                                Assign Rider
                              </button>
                            </div>
                          ) : (
                            <span style={{ fontSize: '0.84rem', color: 'var(--warning)' }}>
                              No riders currently online.
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      )}

      {activeTab === 'menu' && (
        <section>
          {showForm && (
            <form onSubmit={handleFormSubmit} className={styles.formCard}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '18px',
                }}
              >
                <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600 }}>
                  {editingFoodId ? 'Edit Menu Item' : 'Add New Menu Item'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingFoodId(null);
                  }}
                  className="btn btn-ghost btn-sm"
                >
                  Cancel
                </button>
              </div>

              <div className={styles.formGrid}>
                <div className="field">
                  <label htmlFor="dish-name">Dish Name</label>
                  <input
                    id="dish-name"
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Double Smash Burger"
                    className="input"
                  />
                </div>

                <div className="field">
                  <label htmlFor="dish-restaurant">Restaurant</label>
                  <select
                    id="dish-restaurant"
                    value={formData.restaurantId}
                    disabled={Boolean(editingFoodId)}
                    onChange={(e) => setFormData({ ...formData, restaurantId: e.target.value })}
                    className="select"
                  >
                    {restaurants.map((r) => (
                      <option key={r._id} value={r._id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className={styles.formGridThree}>
                <div className="field">
                  <label htmlFor="dish-category">Category</label>
                  <select
                    id="dish-category"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="select"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="dish-price">Price (৳)</label>
                  <input
                    id="dish-price"
                    type="number"
                    min="1"
                    required
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    placeholder="360"
                    className="input"
                  />
                </div>

                <div className="field">
                  <label htmlFor="dish-stock">Stock Quantity</label>
                  <input
                    id="dish-stock"
                    type="number"
                    min="0"
                    required
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                    className="input"
                  />
                </div>
              </div>

              <div className="field">
                <label>Dish Photo</label>
                <div className={styles.uploadBox}>
                  {formData.image ? (
                    <img src={formData.image} alt="Dish preview" className={styles.uploadPreview} />
                  ) : (
                    <div className={styles.uploadPlaceholder}>No photo</div>
                  )}

                  <div className={styles.uploadActions}>
                    <div className={styles.uploadBtnRow}>
                      <label htmlFor="dish-photo-upload" className="btn btn-secondary btn-sm">
                        {uploadingImage ? 'Uploading...' : 'Upload Photo'}
                      </label>
                      <input
                        id="dish-photo-upload"
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={handlePhotoUpload}
                        disabled={uploadingImage}
                        className={styles.hiddenInput}
                      />
                      {formData.image && (
                        <button
                          type="button"
                          onClick={() => setFormData((prev) => ({ ...prev, image: '' }))}
                          className="btn btn-ghost btn-sm"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <span className={styles.uploadHint}>
                      Upload JPG, PNG, WebP, or GIF (max 5 MB) — or paste an image URL below.
                    </span>
                  </div>
                </div>
              </div>

              <div className={styles.formGrid}>
                <div className="field">
                  <label htmlFor="dish-image">Or Photo URL</label>
                  <input
                    id="dish-image"
                    type="url"
                    value={formData.image}
                    onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                    placeholder="https://images.unsplash.com/..."
                    className="input"
                  />
                </div>

                <div className="field">
                  <label htmlFor="dish-prep">Prep Time (minutes)</label>
                  <input
                    id="dish-prep"
                    type="number"
                    min="1"
                    value={formData.prepTimeMinutes}
                    onChange={(e) =>
                      setFormData({ ...formData, prepTimeMinutes: e.target.value })
                    }
                    className="input"
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="dish-desc">Description</label>
                <textarea
                  id="dish-desc"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Ingredients, portion details, or flavor notes..."
                  className="textarea"
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingFoodId(null);
                  }}
                  className="btn btn-secondary btn-sm"
                >
                  Cancel
                </button>
                <button type="submit" disabled={savingForm} className="btn btn-primary btn-sm">
                  {savingForm ? 'Saving...' : editingFoodId ? 'Save Changes' : 'Create Dish'}
                </button>
              </div>
            </form>
          )}

          <div className={styles.filterBar}>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your menu items..."
              className="input"
              aria-label="Search menu items"
            />

            <select
              value={restaurantFilter}
              onChange={(e) => setRestaurantFilter(e.target.value)}
              className="select"
              aria-label="Filter by restaurant"
            >
              <option value="all">All Kitchens</option>
              {restaurants.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.name}
                </option>
              ))}
            </select>

            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
              className="select"
              aria-label="Filter by stock status"
            >
              <option value="all">All Stock States</option>
              <option value="in">In Stock</option>
              <option value="low">Low Stock (≤ 3)</option>
              <option value="out">Stock Out</option>
            </select>
          </div>

          {filteredFoods.length === 0 ? (
            <div className="empty-state">
              <h3>No menu items match</h3>
              <p>Try adjusting your filters or add a new dish to your menu.</p>
            </div>
          ) : (
            <div className={styles.menuList}>
              {filteredFoods.map((food) => {
                const stock = Number(food.stock) || 0;
                const isOut = stock <= 0 || !food.isAvailable;
                const isLow = !isOut && stock <= 3;
                const isBusy = busyFoodId === food._id;
                const draftVal = stockDrafts[food._id] ?? String(stock);
                const draftChanged = String(stock) !== draftVal;

                return (
                  <div key={food._id} className={styles.menuRow}>
                    <div className={styles.menuLeft}>
                      <img
                        src={food.image}
                        alt={food.name}
                        className={`${styles.thumb} ${isOut ? styles.thumbMuted : ''}`}
                      />
                      <div>
                        <div className={styles.itemNameRow}>
                          <span className={styles.itemName}>{food.name}</span>
                          {isOut ? (
                            <span className="status-pill status-failed">Stock Out (0)</span>
                          ) : isLow ? (
                            <span className="status-pill status-pending">Low Stock ({stock})</span>
                          ) : (
                            <span className="status-pill status-paid">In Stock ({stock})</span>
                          )}
                        </div>
                        <div className={styles.itemMeta}>
                          {food.restaurantName} · {food.category} · {formatCurrency(food.price)} ·{' '}
                          {food.ratingCount > 0 ? `★ ${food.ratingAvg}` : 'No ratings'}
                        </div>
                      </div>
                    </div>

                    <div className={styles.menuRight}>
                      <div className={styles.stockControl} aria-label={`Stock for ${food.name}`}>
                        <button
                          type="button"
                          className={styles.stockBtn}
                          disabled={isBusy || stock <= 0}
                          onClick={() => handleUpdateStock(food, stock - 1)}
                          aria-label="Decrease stock"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min="0"
                          value={draftVal}
                          onChange={(e) =>
                            setStockDrafts((prev) => ({ ...prev, [food._id]: e.target.value }))
                          }
                          className={styles.stockInput}
                          aria-label="Stock quantity"
                        />
                        <button
                          type="button"
                          className={styles.stockBtn}
                          disabled={isBusy}
                          onClick={() => handleUpdateStock(food, stock + 1)}
                          aria-label="Increase stock"
                        >
                          +
                        </button>
                      </div>

                      {draftChanged && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleUpdateStock(food, draftVal)}
                          className="btn btn-primary btn-sm"
                        >
                          Save
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openEditForm(food)}
                        className="btn btn-secondary btn-sm"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeleteFood(food)}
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
        </section>
      )}

      {activeTab === 'offers' && (
        <section>
          <PromoManager
            apiPrefix="/owner"
            offers={offers}
            onOffersChange={setOffers}
            onNotice={flashNotice}
            onError={setError}
          />
        </section>
      )}

      {activeTab === 'reviews' && (
        <section>
          {reviews.length === 0 ? (
            <div className="empty-state">
              <h3>No customer reviews yet</h3>
              <p>Reviews submitted by customers after delivery will show up here.</p>
            </div>
          ) : (
            reviews.map((review) => (
              <article key={review._id} className={styles.reviewCard}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    marginBottom: '6px',
                  }}
                >
                  <div>
                    <strong>{review.foodName}</strong>{' '}
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                      by {review.customerName}
                    </span>
                  </div>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    {formatDateTime(review.createdAt)}
                  </span>
                </div>
                <div className={styles.stars} style={{ display: 'inline-flex', gap: '2px' }} aria-label={`${review.rating} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      size={14}
                      fill={s <= review.rating ? 'var(--accent)' : 'none'}
                      color={s <= review.rating ? 'var(--accent)' : 'var(--border-strong)'}
                    />
                  ))}
                </div>
                {review.comment && (
                  <p style={{ margin: '6px 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                    {review.comment}
                  </p>
                )}
              </article>
            ))
          )}
        </section>
      )}

      <ReportIssueModal
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        orderId={reportTarget?.orderId}
        orderNumber={reportTarget?.orderNumber}
        targetType={reportTarget?.targetType}
        targetId={reportTarget?.targetId}
        targetName={reportTarget?.targetName}
        onSubmitted={(msg) => flashNotice(msg)}
      />
    </div>
  );
}
