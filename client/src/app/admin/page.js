'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Ban,
  CheckCircle2,
  CreditCard,
  LayoutDashboard,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Users,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useRealtimeEvents } from '@/lib/useRealtimeEvents';
import { useAuth } from '@/context/AuthContext';
import PromoManager from '@/components/PromoManager';
import {
  formatCurrency,
  formatDateTime,
  formatOrderStatus,
  formatPaymentMethod,
} from '@/lib/format';
import styles from './admin.module.css';

const ORDER_STATUSES = ['pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered'];
const USER_ROLES = ['customer', 'restaurant_owner', 'rider', 'admin'];

const STATUS_COLORS = {
  pending: '#e0a426',
  confirmed: '#2563eb',
  preparing: '#d95d39',
  out_for_delivery: '#7c3aed',
  delivered: '#166549',
};

const EMPTY_RESTAURANT = {
  name: '',
  cuisine: '',
  address: '',
  lat: '23.7937',
  lng: '90.4066',
  ownerId: '',
};

function renderFormattedAi(text) {
  if (!text) return null;
  return text.split('\n').map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <div key={i} style={{ marginBottom: line ? '4px' : '8px' }}>
        {parts.map((part, j) =>
          part.startsWith('**') && part.endsWith('**') ? (
            <strong key={j}>{part.slice(2, -2)}</strong>
          ) : (
            <span key={j}>{part}</span>
          )
        )}
      </div>
    );
  });
}

function OrderStatusDonut({ data = [] }) {
  const total = data.reduce((sum, d) => sum + d.count, 0);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className={styles.donutWrap}>
      <svg width="144" height="144" viewBox="0 0 144 144" aria-label="Order status distribution">
        <circle cx="72" cy="72" r={radius} fill="none" stroke="#f3f1ed" strokeWidth="18" />
        {total > 0 &&
          data
            .filter((d) => d.count > 0)
            .map((d) => {
              const frac = d.count / total;
              const segLen = frac * circumference;
              const dashArray = `${segLen} ${circumference - segLen}`;
              const currentOffset = offset;
              offset += segLen;
              return (
                <circle
                  key={d.status}
                  cx="72"
                  cy="72"
                  r={radius}
                  fill="none"
                  stroke={STATUS_COLORS[d.status] || '#141414'}
                  strokeWidth="18"
                  strokeDasharray={dashArray}
                  strokeDashoffset={-currentOffset}
                  transform="rotate(-90 72 72)"
                />
              );
            })}
        <text
          x="72"
          y="69"
          textAnchor="middle"
          fontSize="22"
          fontWeight="700"
          fill="#121212"
        >
          {total}
        </text>
        <text x="72" y="87" textAnchor="middle" fontSize="11" fill="#646368">
          Orders
        </text>
      </svg>

      <div className={styles.donutLegend}>
        {data.map((d) => (
          <div key={d.status} className={styles.legendRow}>
            <span className={styles.legendLeft}>
              <span
                className={styles.legendDot}
                style={{ backgroundColor: STATUS_COLORS[d.status] || '#141414' }}
              />
              <span>{formatOrderStatus(d.status)}</span>
            </span>
            <strong>{d.count}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const { user, loading: authLoading, isAuthenticated } = useAuth();

  const [activeSection, setActiveSection] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [stats, setStats] = useState(null);
  const [charts, setCharts] = useState(null);
  const [aiSummary, setAiSummary] = useState(null);
  const [users, setUsers] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [orders, setOrders] = useState([]);
  const [offers, setOffers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [reports, setReports] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [reportFilter, setReportFilter] = useState('all');
  const [reportNotes, setReportNotes] = useState({});

  const [busyId, setBusyId] = useState(null);
  const [showRestaurantForm, setShowRestaurantForm] = useState(false);
  const [restaurantForm, setRestaurantForm] = useState(EMPTY_RESTAURANT);
  const [saving, setSaving] = useState(false);

  async function loadDashboard() {
    setError('');
    try {
      const res = await api.get('/admin/dashboard');
      setStats(res.stats || null);
      setCharts(res.charts || null);
      setAiSummary(res.aiSummary || null);
      setUsers(res.users || []);
      setRestaurants(res.restaurants || []);
      setOrders(res.orders || []);
      setOffers(res.offers || []);
      setPayments(res.payments || []);
      setReports(res.reports || []);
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
    setLoading(true);
    loadDashboard();
  }, [authLoading, isAuthenticated, user]);

  useRealtimeEvents({
    onOrderCreated: () => isAuthenticated && user?.role === 'admin' && loadDashboard(),
    onOrderUpdated: () => isAuthenticated && user?.role === 'admin' && loadDashboard(),
    onReportCreated: () => isAuthenticated && user?.role === 'admin' && loadDashboard(),
    onReportUpdated: () => isAuthenticated && user?.role === 'admin' && loadDashboard(),
  });

  function flashNotice(message) {
    setNotice(message);
    setTimeout(() => {
      setNotice((curr) => (curr === message ? '' : curr));
    }, 3500);
  }

  async function handleOrderStatusChange(orderId, status) {
    setBusyId(orderId);
    setError('');
    try {
      const res = await api.patch(`/admin/orders/${orderId}/status`, { status });
      setOrders((prev) => prev.map((o) => (o._id === res.order._id ? res.order : o)));
      flashNotice(`Order ${res.order.orderNumber} set to ${formatOrderStatus(status)}.`);
      loadDashboard();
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
      const res = await api.post('/admin/restaurants', {
        ...restaurantForm,
        lat: Number(restaurantForm.lat),
        lng: Number(restaurantForm.lng),
      });
      setRestaurants((prev) => [res.restaurant, ...prev]);
      setRestaurantForm(EMPTY_RESTAURANT);
      setShowRestaurantForm(false);
      flashNotice(`Restaurant "${res.restaurant.name}" added.`);
      loadDashboard();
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
      flashNotice(`${restaurant.name} marked ${res.restaurant.isOpen ? 'Open' : 'Closed'}.`);
    } catch (err) {
      setError(err.message || 'Failed to update restaurant.');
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

  async function handleToggleUserBlock(targetUser) {
    setBusyId(targetUser._id);
    setError('');
    try {
      const nextBlocked = !targetUser.isBlocked;
      const res = await api.patch(`/admin/users/${targetUser._id}/status`, {
        isBlocked: nextBlocked,
        reason: nextBlocked ? 'Account suspended by Admin moderation' : '',
      });
      setUsers((prev) => prev.map((u) => (u._id === targetUser._id ? res.user : u)));
      flashNotice(res.message);
      loadDashboard();
    } catch (err) {
      setError(err.message || 'Failed to update account access.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleReportDecision(report, action) {
    setBusyId(report._id);
    setError('');
    try {
      const res = await api.patch(`/admin/reports/${report._id}/action`, {
        action,
        adminNote: reportNotes[report._id] || '',
      });
      flashNotice(res.message || 'Report updated.');
      await loadDashboard();
    } catch (err) {
      setError(err.message || 'Failed to process report action.');
    } finally {
      setBusyId(null);
    }
  }

  if (authLoading || loading) {
    return (
      <div style={{ maxWidth: '720px', margin: '48px auto', padding: '0 24px' }}>
        <p className="page-subtitle">Loading Admin Console...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div style={{ maxWidth: '720px', margin: '48px auto', padding: '0 24px' }}>
        <div className="empty-state">
          <h3>Sign in required</h3>
          <p>Log in with the Admin demo account to access platform administration.</p>
          <Link href="/login" className="btn btn-primary">
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  if (user.role !== 'admin') {
    return (
      <div style={{ maxWidth: '720px', margin: '48px auto', padding: '0 24px' }}>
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
      </div>
    );
  }

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'orders', label: 'Orders', icon: ShoppingBag, badge: orders.length },
    { id: 'restaurants', label: 'Restaurants', icon: Store, badge: restaurants.length },
    { id: 'offers', label: 'Promo Offers', icon: Tag, badge: offers.length },
    {
      id: 'reports',
      label: 'Reports',
      icon: ShieldAlert,
      badge: stats?.openReportsCount || 0,
      alert: (stats?.openReportsCount || 0) > 0,
    },
    { id: 'users', label: 'Users', icon: Users, badge: users.length },
    { id: 'payments', label: 'Payments', icon: CreditCard, badge: payments.length },
  ];

  const filteredOrders =
    orderStatusFilter === 'all'
      ? orders
      : orders.filter((o) => o.status === orderStatusFilter);

  const filteredReports =
    reportFilter === 'all' ? reports : reports.filter((r) => r.status === reportFilter);

  const owners = users.filter((u) => u.role === 'restaurant_owner' || u.role === 'admin');
  const maxRestRevenue = Math.max(
    1,
    ...(charts?.revenueByRestaurant || []).map((r) => r.revenue || 0)
  );
  const maxCatRevenue = Math.max(
    1,
    ...(charts?.categoryPerformance || []).map((c) => c.revenue || 0)
  );

  return (
    <div className={`${styles.shell} ${sidebarCollapsed ? styles.shellCollapsed : ''}`}>
      <aside className={styles.sidebar} aria-label="Admin navigation">
        <div className={styles.sidebarHeader}>
          {!sidebarCollapsed && <span className={styles.sidebarTitle}>Admin Console</span>}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className={styles.collapseBtn}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Minimize sidebar'}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Minimize sidebar'}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              title={item.label}
              className={`${styles.navBtn} ${active ? styles.navBtnActive : ''} ${
                sidebarCollapsed ? styles.navBtnCollapsed : ''
              }`}
            >
              <span className={styles.navLeft}>
                <Icon size={17} />
                {!sidebarCollapsed && <span>{item.label}</span>}
              </span>
              {!sidebarCollapsed && item.badge !== undefined && (
                <span className={`${styles.navBadge} ${item.alert ? styles.navBadgeAlert : ''}`}>
                  {item.badge}
                </span>
              )}
              {sidebarCollapsed && item.alert && <span className={styles.navDotAlert} />}
            </button>
          );
        })}
      </aside>

      <div className={styles.content}>
        <div className={styles.headerRow}>
          <div>
            <h1 className="page-title" style={{ fontSize: '1.75rem' }}>
              {navItems.find((i) => i.id === activeSection)?.label || 'Admin Dashboard'}
            </h1>
            <p className="page-subtitle">
              Real-time platform analytics, AI executive briefing, and moderation controls.
            </p>
          </div>

          <button type="button" onClick={loadDashboard} className="btn btn-secondary btn-sm">
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {notice && <div className="alert alert-success">{notice}</div>}

        {activeSection === 'dashboard' && stats && (
          <>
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
                <div className={styles.statLabel}>Users &amp; Moderation</div>
                <div className={styles.statValue}>{stats.totalUsers}</div>
                <div className={styles.statSub}>
                  {stats.openReportsCount} open reports · {stats.blockedUsersCount} suspended
                </div>
              </div>

              <div className={styles.statCard}>
                <div className={styles.statLabel}>Kitchens &amp; Promos</div>
                <div className={styles.statValue}>
                  {stats.openRestaurantsCount}/{stats.totalRestaurants} Open
                </div>
                <div className={styles.statSub}>
                  {stats.activeOffersCount} active promos · {stats.outOfStockCount} out of stock
                </div>
              </div>
            </section>

            {/* Auto-Generated AI Platform Summary */}
            {aiSummary && (
              <section className={styles.aiCard} aria-label="Automatic AI platform summary">
                <div className={styles.aiHeader}>
                  <div className={styles.aiTitleGroup}>
                    <span className={styles.aiIconBox}>
                      <Sparkles size={18} />
                    </span>
                    <div>
                      <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 600 }}>
                        Automated AI Platform Summary
                      </h2>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        Live grounded analysis of sales, restaurants, riders, and open issues
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={loadDashboard}
                    className="btn btn-secondary btn-sm"
                  >
                    <RefreshCw size={13} /> Regenerate
                  </button>
                </div>

                {aiSummary.metrics && aiSummary.metrics.length > 0 && (
                  <div className={styles.aiMetrics}>
                    {aiSummary.metrics.map((m) => (
                      <div key={m.label} className={styles.aiMetricChip}>
                        <span style={{ color: 'var(--text-muted)' }}>{m.label}: </span>
                        <strong>{m.value}</strong>
                      </div>
                    ))}
                  </div>
                )}

                <div className={styles.aiBody}>{renderFormattedAi(aiSummary.reply)}</div>
              </section>
            )}

            {/* Visual Graphs & Charts */}
            {charts && (
              <section className={styles.chartsGrid} aria-label="System analytics charts">
                <div className={styles.chartCard}>
                  <h3 className={styles.chartTitle}>Revenue by Restaurant</h3>
                  <p className={styles.chartSub}>
                    Paid &amp; delivered dish revenue across partner kitchens
                  </p>
                  <div className={styles.barList}>
                    {(charts.revenueByRestaurant || []).map((item) => {
                      const pct = Math.max(
                        item.revenue > 0 ? 8 : 2,
                        Math.round((item.revenue / maxRestRevenue) * 100)
                      );
                      return (
                        <div key={item.id}>
                          <div className={styles.barItemHeader}>
                            <span>
                              <strong>{item.name}</strong>{' '}
                              <span style={{ color: 'var(--text-muted)' }}>
                                ({item.unitsSold} sold)
                              </span>
                            </span>
                            <strong>{formatCurrency(item.revenue)}</strong>
                          </div>
                          <div className={styles.barTrack}>
                            <div className={styles.barFill} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className={styles.chartCard}>
                  <h3 className={styles.chartTitle}>Order Lifecycle Breakdown</h3>
                  <p className={styles.chartSub}>Current distribution across delivery stages</p>
                  <OrderStatusDonut data={charts.orderStatusDistribution || []} />
                </div>

                <div className={styles.chartCard}>
                  <h3 className={styles.chartTitle}>Sales by Food Category</h3>
                  <p className={styles.chartSub}>Revenue &amp; unit velocity per menu category</p>
                  <div className={styles.barList}>
                    {(charts.categoryPerformance || []).map((cat) => {
                      const pct = Math.max(
                        cat.revenue > 0 ? 8 : 2,
                        Math.round((cat.revenue / maxCatRevenue) * 100)
                      );
                      return (
                        <div key={cat.category}>
                          <div className={styles.barItemHeader}>
                            <span>
                              <strong>{cat.category}</strong>{' '}
                              <span style={{ color: 'var(--text-muted)' }}>
                                ({cat.units} sold · {cat.dishCount} items)
                              </span>
                            </span>
                            <strong>{formatCurrency(cat.revenue)}</strong>
                          </div>
                          <div className={styles.barTrack}>
                            <div
                              className={`${styles.barFill} ${styles.barFillSecondary}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className={styles.chartCard}>
                  <h3 className={styles.chartTitle}>Users, Payments &amp; Moderation Health</h3>
                  <p className={styles.chartSub}>Platform accounts and gateway reliability</p>

                  <div className={styles.barList}>
                    <div>
                      <div className={styles.barItemHeader}>
                        <span>Payment Success Rate</span>
                        <strong>
                          {charts.paymentHealth.paid} paid / {charts.paymentHealth.failed} failed
                        </strong>
                      </div>
                      <div className={styles.barTrack}>
                        <div
                          className={styles.barFill}
                          style={{
                            background: 'var(--success)',
                            width: `${
                              charts.paymentHealth.paid + charts.paymentHealth.failed > 0
                                ? Math.round(
                                    (charts.paymentHealth.paid /
                                      (charts.paymentHealth.paid + charts.paymentHealth.failed)) *
                                      100
                                  )
                                : 100
                            }%`,
                          }}
                        />
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '10px',
                        marginTop: '6px',
                      }}
                    >
                      <div className={styles.aiMetricChip}>
                        <span style={{ color: 'var(--text-muted)' }}>Customers</span>
                        <div style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                          {stats.roleCounts?.customer || 0}
                        </div>
                      </div>
                      <div className={styles.aiMetricChip}>
                        <span style={{ color: 'var(--text-muted)' }}>Riders</span>
                        <div style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                          {stats.roleCounts?.rider || 0}
                        </div>
                      </div>
                      <div className={styles.aiMetricChip}>
                        <span style={{ color: 'var(--text-muted)' }}>Owners</span>
                        <div style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                          {stats.roleCounts?.restaurant_owner || 0}
                        </div>
                      </div>
                      <div className={styles.aiMetricChip}>
                        <span style={{ color: 'var(--text-muted)' }}>Open Reports</span>
                        <div
                          style={{
                            fontSize: '1.15rem',
                            fontWeight: 700,
                            color: stats.openReportsCount > 0 ? 'var(--danger)' : 'var(--success)',
                          }}
                        >
                          {stats.openReportsCount}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </>
        )}

        {activeSection === 'orders' && (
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
                        {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                        {order.riderName ? ` · Rider: ${order.riderName}` : ''} ·{' '}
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

        {activeSection === 'restaurants' && (
          <section>
            <div className={styles.sectionBar}>
              <span className={styles.rowMeta}>
                Restaurants with active processing orders cannot be marked closed until delivered.
              </span>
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
                      onChange={(e) =>
                        setRestaurantForm({ ...restaurantForm, name: e.target.value })
                      }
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
                <div className={styles.formGrid}>
                  <div className="field">
                    <label htmlFor="rest-lat">Latitude (Map Pin)</label>
                    <input
                      id="rest-lat"
                      type="number"
                      step="0.0001"
                      value={restaurantForm.lat}
                      onChange={(e) =>
                        setRestaurantForm({ ...restaurantForm, lat: e.target.value })
                      }
                      className="input"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="rest-lng">Longitude (Map Pin)</label>
                    <input
                      id="rest-lng"
                      type="number"
                      step="0.0001"
                      value={restaurantForm.lng}
                      onChange={(e) =>
                        setRestaurantForm({ ...restaurantForm, lng: e.target.value })
                      }
                      className="input"
                    />
                  </div>
                </div>
                <button type="submit" disabled={saving} className="btn btn-primary btn-sm">
                  {saving ? 'Adding...' : 'Create Restaurant'}
                </button>
              </form>
            )}

            <div className={styles.list}>
              {restaurants.map((rest) => {
                const hasActiveOrders = (rest.activeOrdersCount || 0) > 0;
                return (
                  <div key={rest._id} className={styles.rowCard}>
                    <div className={styles.rowMain}>
                      <div className={styles.rowTitle}>
                        <span>{rest.name}</span>
                        <span
                          className={`status-pill ${rest.isOpen ? 'status-paid' : 'status-failed'}`}
                        >
                          {rest.isOpen ? 'Open' : 'Closed'}
                        </span>
                        {rest.ownerBlocked && (
                          <span className="status-pill status-failed">Owner Suspended</span>
                        )}
                        {hasActiveOrders && (
                          <span className="status-pill status-pending">
                            {rest.activeOrdersCount} processing{' '}
                            {rest.activeOrdersCount === 1 ? 'order' : 'orders'}
                          </span>
                        )}
                      </div>
                      <div className={styles.rowMeta}>
                        {rest.cuisine} · {rest.address} · Owner: {rest.ownerName} ·{' '}
                        {rest.dishCount} dishes ·{' '}
                        <MapPin size={12} style={{ display: 'inline' }} /> {rest.lat?.toFixed(4)},{' '}
                        {rest.lng?.toFixed(4)}
                      </div>
                    </div>

                    <div className={styles.rowActions}>
                      <button
                        type="button"
                        disabled={busyId === rest._id || (rest.isOpen && hasActiveOrders)}
                        title={
                          rest.isOpen && hasActiveOrders
                            ? 'Cannot close while orders are still being processed'
                            : ''
                        }
                        onClick={() => handleToggleRestaurant(rest)}
                        className="btn btn-secondary btn-sm"
                      >
                        {rest.isOpen
                          ? hasActiveOrders
                            ? 'Order Processing'
                            : 'Mark Closed'
                          : 'Mark Open'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {activeSection === 'offers' && (
          <section>
            <PromoManager
              apiPrefix="/admin"
              offers={offers}
              onOffersChange={(nextOffers) => {
                setOffers(nextOffers);
                loadDashboard();
              }}
              onNotice={flashNotice}
              onError={setError}
            />
          </section>
        )}

        {activeSection === 'reports' && (
          <section>
            <div className={styles.sectionBar}>
              <span className={styles.rowMeta}>
                Review complaints from customers, riders, and restaurant owners. Deactivate or block
                violating accounts directly.
              </span>
              <select
                value={reportFilter}
                onChange={(e) => setReportFilter(e.target.value)}
                className={`select ${styles.inlineSelect}`}
                aria-label="Filter reports"
              >
                <option value="all">All Reports ({reports.length})</option>
                <option value="open">Open ({stats?.openReportsCount || 0})</option>
                <option value="resolved">Resolved</option>
                <option value="dismissed">Dismissed</option>
              </select>
            </div>

            {filteredReports.length === 0 ? (
              <div className="empty-state">
                <h3>No reports in this queue</h3>
                <p>
                  Complaints submitted by customers, riders, or restaurant owners appear here for
                  review and moderation.
                </p>
              </div>
            ) : (
              <div className={styles.list}>
                {filteredReports.map((rep) => {
                  const isOpen = rep.status === 'open';
                  const blockLabel =
                    rep.targetType === 'rider'
                      ? 'Deactivate Rider'
                      : rep.targetType === 'restaurant'
                        ? 'Close Owner Access'
                        : 'Block Customer';

                  return (
                    <article
                      key={rep._id}
                      className={`${styles.reportCard} ${isOpen ? styles.reportCardOpen : ''}`}
                    >
                      <div className={styles.rowTitle}>
                        <span>{rep.category}</span>
                        <span
                          className={`status-pill ${
                            rep.status === 'open'
                              ? 'status-failed'
                              : rep.status === 'resolved'
                                ? 'status-paid'
                                : 'status-pending'
                          }`}
                        >
                          {rep.status}
                        </span>
                        <span className="status-pill">Target: {rep.targetType}</span>
                        {rep.targetBlocked && (
                          <span className="status-pill status-failed">Account Suspended</span>
                        )}
                      </div>

                      <div className={styles.rowMeta} style={{ marginBottom: '10px' }}>
                        Reported by <strong>{rep.reporterName}</strong> (
                        {rep.reporterRole.replace('_', ' ')}) against{' '}
                        <strong>{rep.targetName}</strong>
                        {rep.orderNumber ? ` · Order ${rep.orderNumber}` : ''} ·{' '}
                        {formatDateTime(rep.createdAt)}
                      </div>

                      <p style={{ margin: '0 0 14px', fontSize: '0.9rem' }}>{rep.description}</p>

                      {isOpen ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          <input
                            type="text"
                            value={reportNotes[rep._id] || ''}
                            onChange={(e) =>
                              setReportNotes((prev) => ({ ...prev, [rep._id]: e.target.value }))
                            }
                            placeholder="Optional admin moderation note or suspension reason..."
                            className="input"
                          />
                          <div className={styles.rowActions}>
                            <button
                              type="button"
                              disabled={busyId === rep._id || rep.targetBlocked}
                              onClick={() => handleReportDecision(rep, 'block_target')}
                              className="btn btn-danger btn-sm"
                            >
                              <Ban size={14} /> {rep.targetBlocked ? 'Already Blocked' : blockLabel}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === rep._id}
                              onClick={() => handleReportDecision(rep, 'resolve')}
                              className="btn btn-secondary btn-sm"
                            >
                              <CheckCircle2 size={14} /> Mark Resolved
                            </button>
                            <button
                              type="button"
                              disabled={busyId === rep._id}
                              onClick={() => handleReportDecision(rep, 'dismiss')}
                              className="btn btn-ghost btn-sm"
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className={styles.rowMeta}>
                          <strong>Action:</strong> {rep.actionTaken || rep.status}
                          {rep.adminNote ? ` · Note: "${rep.adminNote}"` : ''}
                          {rep.resolvedBy ? ` · Reviewed by ${rep.resolvedBy}` : ''}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeSection === 'users' && (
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
                        {account.isBlocked ? (
                          <span className="status-pill status-failed">Blocked / Suspended</span>
                        ) : (
                          <span className="status-pill status-paid">Active</span>
                        )}
                        {isSelf && <span className={styles.rowMeta}>(You)</span>}
                      </div>
                      <div className={styles.rowMeta}>
                        {account.email}
                        {account.phone ? ` · ${account.phone}` : ''}
                        {account.isBlocked && account.blockedReason
                          ? ` · Reason: ${account.blockedReason}`
                          : ''}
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

                      {!isSelf && (
                        <button
                          type="button"
                          disabled={busyId === account._id}
                          onClick={() => handleToggleUserBlock(account)}
                          className={`btn btn-sm ${
                            account.isBlocked ? 'btn-secondary' : 'btn-danger'
                          }`}
                        >
                          {account.isBlocked ? 'Reactivate' : 'Deactivate / Block'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {activeSection === 'payments' && (
          <section>
            {payments.length === 0 ? (
              <div className="empty-state">
                <h3>No payment transactions yet</h3>
                <p>Completed and failed SSLCommerz Sandbox attempts will be logged here.</p>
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
                        {formatPaymentMethod(payment.method)}
                        {payment.accountMasked ? ` (${payment.accountMasked})` : ''} ·{' '}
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
    </div>
  );
}
