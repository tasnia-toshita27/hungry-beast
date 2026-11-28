'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatCurrency, formatDateTime, formatOrderStatus } from '@/lib/format';
import styles from './orders.module.css';

export default function OrdersPage() {
  const { loading: authLoading, isAuthenticated } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading || !isAuthenticated) {
      setLoading(false);
      return;
    }

    let active = true;

    async function fetchOrders() {
      setLoading(true);
      setError('');
      try {
        const res = await api.get('/orders');
        if (active) setOrders(res.orders || []);
      } catch (err) {
        if (active) setError(err.message || 'Unable to load orders.');
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchOrders();
    return () => {
      active = false;
    };
  }, [authLoading, isAuthenticated]);

  if (authLoading || loading) {
    return <p className="page-subtitle">Loading your orders...</p>;
  }

  if (!isAuthenticated) {
    return (
      <div className="empty-state">
        <h3>Sign in to view your orders</h3>
        <p>Log in with your customer account to track active orders and view order history.</p>
        <Link href="/login" className="btn btn-primary">
          Go to Login
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Your Orders</h1>
        <p className="page-subtitle">Track live order progress, payment status, and past meals.</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {orders.length === 0 ? (
        <div className="empty-state">
          <h3>No orders yet</h3>
          <p>When you place an order, you can track its progress here.</p>
          <Link href="/menu" className="btn btn-primary">
            Explore Menu
          </Link>
        </div>
      ) : (
        <div className={styles.list}>
          {orders.map((order) => (
            <div key={order._id} className={styles.orderCard}>
              <div>
                <div className={styles.orderTitle}>
                  <span className={styles.orderNumber}>{order.orderNumber}</span>
                  <span className={`status-pill status-${order.status}`}>
                    {formatOrderStatus(order.status)}
                  </span>
                  <span className={`status-pill status-${order.paymentStatus}`}>
                    Payment: {order.paymentStatus}
                  </span>
                </div>
                <div className={styles.orderMeta}>
                  {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')} ·{' '}
                  {formatDateTime(order.createdAt)}
                </div>
              </div>

              <div className={styles.orderRight}>
                <span className={styles.amount}>{formatCurrency(order.totalAmount)}</span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {order.paymentStatus !== 'paid' && (
                    <Link href={`/checkout/pay/${order._id}`} className="btn btn-primary btn-sm">
                      Pay Now
                    </Link>
                  )}
                  <Link href={`/orders/${order._id}`} className="btn btn-secondary btn-sm">
                    Track Order
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
