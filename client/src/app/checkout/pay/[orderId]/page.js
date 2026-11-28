'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatCurrency, formatPaymentMethod } from '@/lib/format';
import styles from './pay.module.css';

const PAYMENT_METHODS = [
  {
    id: 'demo_card',
    label: 'Demo Card',
    description: 'Simulated Visa / Mastercard checkout (no real charge).',
  },
  {
    id: 'demo_wallet',
    label: 'Demo Mobile Wallet',
    description: 'Simulated mobile wallet payment (e.g. bKash / Nagad sandbox).',
  },
  {
    id: 'cod',
    label: 'Cash on Delivery',
    description: 'Confirm order now and pay the rider in cash upon delivery.',
  },
];

export default function DemoPaymentPage() {
  const params = useParams();
  const orderId = params?.orderId;
  const { loading: authLoading, isAuthenticated } = useAuth();

  const [order, setOrder] = useState(null);
  const [method, setMethod] = useState('demo_card');
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (authLoading || !isAuthenticated || !orderId) return;
    let active = true;

    async function loadOrder() {
      setLoading(true);
      setError('');
      try {
        const res = await api.get(`/orders/${orderId}`);
        if (active) {
          setOrder(res.order);
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load order.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadOrder();
    return () => {
      active = false;
    };
  }, [orderId, authLoading, isAuthenticated]);

  async function handleSimulatePayment(outcome) {
    if (!order) return;
    setError('');
    setResult(null);
    setProcessing(true);

    try {
      const res = await api.post('/payments/demo/process', {
        orderId: order._id,
        method,
        outcome,
      });
      setOrder(res.order);
      setResult(res);
    } catch (err) {
      setError(err.message || 'Payment simulation failed.');
    } finally {
      setProcessing(false);
    }
  }

  if (authLoading || loading) {
    return <p className="page-subtitle">Loading payment session...</p>;
  }

  if (!isAuthenticated) {
    return (
      <div className="empty-state">
        <h3>Authentication required</h3>
        <p>Please log in to complete payment for your order.</p>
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
        <p>{error || 'We could not find this order.'}</p>
        <Link href="/orders" className="btn btn-secondary">
          View Orders
        </Link>
      </div>
    );
  }

  const isPaid = order.paymentStatus === 'paid';

  return (
    <div>
      <div className="page-header">
        <span className="status-pill" style={{ marginBottom: '10px' }}>
          Demo Payment Gateway (PAYMENT_PROVIDER=demo)
        </span>
        <h1 className="page-title">Pay for Order {order.orderNumber}</h1>
        <p className="page-subtitle">
          Select a demo payment method and test either a successful or failed transaction.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {result && (
        <div
          className={`alert ${result.payment.status === 'paid' ? 'alert-success' : 'alert-error'}`}
        >
          <strong>{result.message}</strong> — Transaction Ref:{' '}
          <code>{result.payment.transactionRef}</code>
        </div>
      )}

      <div className={styles.layout}>
        <section className="card">
          <h2 style={{ margin: '0 0 16px', fontSize: '1.1rem', fontWeight: 600 }}>
            Payment Method
          </h2>

          {isPaid ? (
            <div>
              <div className="alert alert-success">
                Payment confirmed via {formatPaymentMethod(order.paymentMethod)}.
              </div>
              {order.latestTransactionRef && (
                <div className={styles.receiptBox}>
                  <div>
                    <strong>Transaction Reference:</strong> <code>{order.latestTransactionRef}</code>
                  </div>
                  <div>
                    <strong>Amount Paid:</strong> {formatCurrency(order.totalAmount)}
                  </div>
                </div>
              )}
              <div style={{ marginTop: '20px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                <Link href={`/orders/${order._id}`} className="btn btn-primary">
                  Track Order →
                </Link>
                <Link href="/orders" className="btn btn-secondary">
                  All Orders
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className={styles.methodList}>
                {PAYMENT_METHODS.map((option) => (
                  <label
                    key={option.id}
                    className={`${styles.methodOption} ${
                      method === option.id ? styles.methodSelected : ''
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={option.id}
                      checked={method === option.id}
                      onChange={() => setMethod(option.id)}
                      style={{ marginTop: '3px' }}
                    />
                    <div>
                      <div className={styles.methodTitle}>{option.label}</div>
                      <div className={styles.methodDesc}>{option.description}</div>
                    </div>
                  </label>
                ))}
              </div>

              <div className={styles.simButtons}>
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleSimulatePayment('success')}
                  className="btn btn-primary"
                >
                  {processing ? 'Processing...' : 'Simulate Payment Success'}
                </button>
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleSimulatePayment('failure')}
                  className="btn btn-danger"
                >
                  {processing ? 'Processing...' : 'Simulate Payment Failure'}
                </button>
              </div>

              <div style={{ marginTop: '16px' }}>
                <Link href={`/orders/${order._id}`} className="text-link">
                  View order status page →
                </Link>
              </div>
            </>
          )}
        </section>

        <aside className="card">
          <h2 style={{ margin: '0 0 16px', fontSize: '1.1rem', fontWeight: 600 }}>
            Order Summary
          </h2>

          <div style={{ marginBottom: '14px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <span className={`status-pill status-${order.paymentStatus}`}>
              Payment: {order.paymentStatus}
            </span>
            <span className={`status-pill status-${order.status}`}>
              Order: {order.status.replace(/_/g, ' ')}
            </span>
          </div>

          <div
            style={{
              borderBottom: '1px solid var(--border)',
              paddingBottom: '14px',
              marginBottom: '14px',
            }}
          >
            {order.items.map((item) => (
              <div key={item.foodId} className={styles.summaryRow}>
                <span>
                  {item.name} × {item.quantity}
                </span>
                <span>{formatCurrency(item.price * item.quantity)}</span>
              </div>
            ))}
          </div>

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
            <span>Total Due</span>
            <span>{formatCurrency(order.totalAmount)}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
