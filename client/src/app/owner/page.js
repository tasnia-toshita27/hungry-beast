'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useRealtimeEvents } from '@/lib/useRealtimeEvents';
import { useAuth } from '@/context/AuthContext';
import { formatCurrency, formatDateTime, formatOrderStatus } from '@/lib/format';
import styles from './owner.module.css';

const CATEGORIES = ['Burgers', 'Pizza', 'Rice & Bowls', 'Desserts', 'Drinks'];

const NEXT_STATUS_ACTION = {
  pending: { next: 'confirmed', label: 'Confirm Order' },
  confirmed: { next: 'preparing', label: 'Start Preparing' },
  preparing: { next: 'out_for_delivery', label: 'Send Out for Delivery' },
  out_for_delivery: { next: 'delivered', label: 'Mark Delivered' },
};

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

  const [activeTab, setActiveTab] = useState('menu');
  const [restaurants, setRestaurants] = useState([]);
  const [stats, setStats] = useState(null);
  const [foods, setFoods] = useState([]);
  const [orders, setOrders] = useState([]);
  const [reviews, setReviews] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Menu filters
  const [search, setSearch] = useState('');
  const [restaurantFilter, setRestaurantFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');

  // Stock draft edits & busy states
  const [stockDrafts, setStockDrafts] = useState({});
  const [busyFoodId, setBusyFoodId] = useState(null);
  const [busyOrderId, setBusyOrderId] = useState(null);

  // Add / Edit dish form
  const [showForm, setShowForm] = useState(false);
  const [editingFoodId, setEditingFoodId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [savingForm, setSavingForm] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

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
      if (!order) return;
      setOrders((prev) => {
        if (prev.some((o) => o._id === order._id)) return prev;
        const nextOrders = [order, ...prev];
        setFoods((currFoods) => {
          recomputeStats(currFoods, nextOrders);
          return currFoods;
        });
        return nextOrders;
      });
    },
    onOrderUpdated: ({ order }) => {
      if (!order) return;
      setOrders((prev) => {
        const nextOrders = prev.map((o) => (o._id === order._id ? order : o));
        setFoods((currFoods) => {
          recomputeStats(currFoods, nextOrders);
          return currFoods;
        });
        return nextOrders;
      });
    },
  });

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

  function flashNotice(message) {
    setNotice(message);
    setTimeout(() => {
      setNotice((curr) => (curr === message ? '' : curr));
    }, 3000);
  }

  async function handleUpdateStock(food, nextStockValue) {
    const parsed = Math.max(0, parseInt(nextStockValue, 10) || 0);
    setBusyFoodId(food._id);
    setError('');
    try {
      const res = await api.patch(`/owner/foods/${food._id}`, { stock: parsed });
      const updated = res.food;
      setFoods((prev) => prev.map((f) => (f._id === updated._id ? updated : f)));
      setStockDrafts((prev) => ({ ...prev, [updated._id]: String(updated.stock) }));
      recomputeStats(foods.map((f) => (f._id === updated._id ? updated : f)), orders);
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

  if (authLoading || loading) {
    return <p className="page-subtitle">Loading Restaurant Owner Dashboard...</p>;
  }

  if (!isAuthenticated) {
    return (
      <div className="empty-state">
        <h3>Sign in required</h3>
        <p>Log in with a restaurant owner account to manage menu stock and incoming orders.</p>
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
            {restaurants.length === 1 ? 'kitchen' : 'kitchens'}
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
            <div className={styles.statLabel}>Menu Items</div>
            <div className={styles.statValue}>{stats.totalItems}</div>
            <div className={styles.statSub}>
              {stats.totalItems - stats.outOfStockCount} currently available
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statLabel}>Stock Alerts</div>
            <div className={styles.statValue}>{stats.outOfStockCount} Out</div>
            <div className={styles.statSub}>{stats.lowStockCount} low stock (≤ 3 left)</div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statLabel}>Active Orders</div>
            <div className={styles.statValue}>{stats.activeOrdersCount}</div>
            <div className={styles.statSub}>{stats.totalOrders} total orders</div>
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
          aria-selected={activeTab === 'menu'}
          onClick={() => setActiveTab('menu')}
          className={`${styles.tab} ${activeTab === 'menu' ? styles.tabActive : ''}`}
        >
          Menu &amp; Stock ({foods.length})
        </button>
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
          aria-selected={activeTab === 'reviews'}
          onClick={() => setActiveTab('reviews')}
          className={`${styles.tab} ${activeTab === 'reviews' ? styles.tabActive : ''}`}
        >
          Reviews ({reviews.length})
        </button>
      </div>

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

      {activeTab === 'orders' && (
        <section>
          {orders.length === 0 ? (
            <div className="empty-state">
              <h3>No incoming orders yet</h3>
              <p>Customer orders placed for your dishes will appear here in real time.</p>
            </div>
          ) : (
            orders.map((order) => {
              const nextAction = NEXT_STATUS_ACTION[order.status];
              const isBusy = busyOrderId === order._id;

              return (
                <article key={order._id} className={styles.orderCard}>
                  <div className={styles.orderTop}>
                    <div>
                      <div className={styles.orderTitle}>
                        <span className={styles.orderNum}>{order.orderNumber}</span>
                        <span className={`status-pill status-${order.status}`}>
                          {formatOrderStatus(order.status)}
                        </span>
                        <span className={`status-pill status-${order.paymentStatus}`}>
                          Payment: {order.paymentStatus}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                        Placed {formatDateTime(order.createdAt)} · Total{' '}
                        <strong>{formatCurrency(order.totalAmount)}</strong>
                      </div>
                    </div>

                    <div className={styles.orderActions}>
                      {nextAction ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleOrderStatusUpdate(order._id, nextAction.next)}
                          className="btn btn-primary btn-sm"
                        >
                          {isBusy ? 'Updating...' : nextAction.label}
                        </button>
                      ) : (
                        <span className="status-pill status-delivered">Completed</span>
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
                    </div>
                  </div>
                </article>
              );
            })
          )}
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
                <div className={styles.stars} aria-label={`${review.rating} out of 5 stars`}>
                  {'★'.repeat(review.rating)}
                  {'☆'.repeat(5 - review.rating)}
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
    </div>
  );
}
