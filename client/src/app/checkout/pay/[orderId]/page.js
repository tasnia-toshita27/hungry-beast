'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  CreditCard,
  KeyRound,
  Lock,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatCurrency, formatPaymentMethod } from '@/lib/format';
import styles from './pay.module.css';

const METHODS = [
  { id: 'bkash', label: 'bKash', icon: Smartphone },
  { id: 'nagad', label: 'Nagad', icon: Smartphone },
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'cod', label: 'Cash', icon: Banknote },
];

function formatCardNumberInput(value) {
  const digits = value.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiryInput(value) {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return digits;
}

export default function SslCommerzPaymentPage() {
  const params = useParams();
  const orderId = params?.orderId;
  const { loading: authLoading, isAuthenticated } = useAuth();

  const [order, setOrder] = useState(null);
  const [method, setMethod] = useState('bkash');
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  // Mobile banking (bKash / Nagad) 3-step state: 'number' -> 'otp' -> 'pin'
  const [mobileStep, setMobileStep] = useState('number');
  const [mobileNumber, setMobileNumber] = useState('01711000101');
  const [sandboxOtp, setSandboxOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [pinInput, setPinInput] = useState('');

  // Card state
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');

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
          if (res.order?.deliveryAddress?.fullName) {
            setCardHolder(res.order.deliveryAddress.fullName);
          }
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

  function switchMethod(nextMethod) {
    setMethod(nextMethod);
    setError('');
    setResult(null);
    setMobileStep('number');
    setSandboxOtp('');
    setOtpInput('');
    setPinInput('');
  }

  async function handleSendOtp(e) {
    e.preventDefault();
    setError('');
    setProcessing(true);
    try {
      const res = await api.post('/payments/sslcommerz/otp/send', {
        orderId: order._id,
        method,
        mobileNumber,
      });
      setSandboxOtp(res.sandboxOtp);
      setOtpInput('');
      setMobileStep('otp');
    } catch (err) {
      setError(err.message || 'Failed to send OTP.');
    } finally {
      setProcessing(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    setError('');
    setProcessing(true);
    try {
      await api.post('/payments/sslcommerz/otp/verify', {
        orderId: order._id,
        method,
        mobileNumber,
        otp: otpInput,
      });
      setPinInput('');
      setMobileStep('pin');
    } catch (err) {
      setError(err.message || 'OTP verification failed.');
    } finally {
      setProcessing(false);
    }
  }

  async function handleConfirmPayment(outcome = 'success') {
    if (!order) return;
    setError('');
    setResult(null);
    setProcessing(true);

    try {
      const payload = {
        orderId: order._id,
        method,
        outcome,
      };

      if (method === 'bkash' || method === 'nagad') {
        payload.mobileNumber = mobileNumber;
        payload.otp = otpInput;
        payload.pin = pinInput;
      } else if (method === 'card') {
        payload.cardDetails = {
          cardNumber,
          cardHolder,
          expiry,
          cvv,
        };
      }

      const res = await api.post('/payments/sslcommerz/process', payload);
      setOrder(res.order);
      setResult(res);
      if (res.payment.status !== 'paid') {
        setMobileStep('number');
        setSandboxOtp('');
        setOtpInput('');
        setPinInput('');
      }
    } catch (err) {
      setError(err.message || 'Payment could not be processed.');
    } finally {
      setProcessing(false);
    }
  }

  async function handleHostedRedirect() {
    setError('');
    setProcessing(true);
    try {
      const res = await api.post('/payments/sslcommerz/init', { orderId: order._id });
      if (res.mode === 'hosted_redirect' && res.gatewayUrl) {
        window.location.href = res.gatewayUrl;
      }
    } catch (err) {
      setError(err.message || 'Unable to launch hosted gateway.');
    } finally {
      setProcessing(false);
    }
  }

  function fillDemoCard() {
    setCardNumber('4242 4242 4242 4242');
    setCardHolder(order?.deliveryAddress?.fullName || 'Amina Rahman');
    setExpiry('12/28');
    setCvv('123');
    setError('');
  }

  if (authLoading || loading) {
    return <p className="page-subtitle">Initializing SSLCommerz Sandbox checkout...</p>;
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
  const walletLabel = method === 'bkash' ? 'bKash' : 'Nagad';

  return (
    <div>
      <div className="page-header">
        <span className="status-pill" style={{ marginBottom: '10px', gap: '6px' }}>
          <ShieldCheck size={14} /> SSLCommerz Sandbox Gateway
        </span>
        <h1 className="page-title">Complete Payment · {order.orderNumber}</h1>
        <p className="page-subtitle">
          Pay securely via bKash, Nagad (Number → 6-Digit OTP → PIN), Card, or Cash on Delivery.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {result && (
        <div
          className={`alert ${result.payment.status === 'paid' ? 'alert-success' : 'alert-error'}`}
        >
          <strong>{result.message}</strong> · Ref: <code>{result.payment.transactionRef}</code>
        </div>
      )}

      <div className={styles.layout}>
        <section className={styles.gatewayCard}>
          <div className={styles.gatewayHeader}>
            <div className={styles.gatewayBrand}>
              <ShieldCheck size={20} />
              <div>
                <div className={styles.gatewayTitle}>SSLCommerz Sandbox</div>
                <div className={styles.gatewaySub}>
                  Merchant: HungryBeast · {order.orderNumber}
                </div>
              </div>
            </div>
            <span className={styles.secureBadge}>
              <Lock size={12} /> Test Mode
            </span>
          </div>

          <div className={styles.gatewayBody}>
            {isPaid ? (
              <div>
                <div
                  className="alert alert-success"
                  style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  <CheckCircle2 size={18} />
                  <span>
                    Payment verified via <strong>{formatPaymentMethod(order.paymentMethod)}</strong>
                    . Your order is now with the restaurant.
                  </span>
                </div>

                <div className={styles.receiptBox}>
                  <div>
                    <strong>Transaction Ref:</strong>{' '}
                    <code>{order.latestTransactionRef || 'Verified'}</code>
                  </div>
                  <div>
                    <strong>Amount Paid:</strong> {formatCurrency(order.totalAmount)} (BDT)
                  </div>
                  <div>
                    <strong>Gateway:</strong> SSLCommerz Sandbox
                  </div>
                </div>

                <div className={styles.actionRow}>
                  <Link href={`/orders/${order._id}`} className="btn btn-primary">
                    Track Live Order <ArrowRight size={16} />
                  </Link>
                  <Link href="/orders" className="btn btn-secondary">
                    All Orders
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className={styles.methodTabs} role="tablist" aria-label="Payment methods">
                  {METHODS.map((m) => {
                    const Icon = m.icon;
                    const active = method === m.id;
                    const activeClass =
                      m.id === 'bkash'
                        ? styles.bkashActive
                        : m.id === 'nagad'
                          ? styles.nagadActive
                          : styles.methodTabActive;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => switchMethod(m.id)}
                        className={`${styles.methodTab} ${active ? activeClass : ''}`}
                      >
                        <Icon size={18} />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                {(method === 'bkash' || method === 'nagad') && (
                  <div>
                    <div className={styles.stepBar}>
                      <span
                        className={`${styles.stepChip} ${
                          mobileStep === 'number' ? styles.stepChipActive : styles.stepChipDone
                        }`}
                      >
                        1. Mobile Number
                      </span>
                      <span
                        className={`${styles.stepChip} ${
                          mobileStep === 'otp'
                            ? styles.stepChipActive
                            : mobileStep === 'pin'
                              ? styles.stepChipDone
                              : ''
                        }`}
                      >
                        2. 6-Digit OTP
                      </span>
                      <span
                        className={`${styles.stepChip} ${
                          mobileStep === 'pin' ? styles.stepChipActive : ''
                        }`}
                      >
                        3. {walletLabel} PIN
                      </span>
                    </div>

                    {mobileStep === 'number' && (
                      <form onSubmit={handleSendOtp}>
                        <div className="field">
                          <label htmlFor="mfs-number">{walletLabel} Account Number</label>
                          <input
                            id="mfs-number"
                            type="tel"
                            required
                            maxLength={11}
                            value={mobileNumber}
                            onChange={(e) =>
                              setMobileNumber(e.target.value.replace(/\D/g, '').slice(0, 11))
                            }
                            placeholder="01711000101"
                            className="input"
                          />
                        </div>
                        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 0 }}>
                          Enter any valid 11-digit BD mobile number. A 6-digit sandbox OTP will be
                          generated for verification.
                        </p>
                        <div className={styles.actionRow}>
                          <button type="submit" disabled={processing} className="btn btn-primary">
                            {processing ? 'Sending OTP...' : `Send 6-Digit OTP`}
                          </button>
                        </div>
                      </form>
                    )}

                    {mobileStep === 'otp' && (
                      <form onSubmit={handleVerifyOtp}>
                        {sandboxOtp && (
                          <div className={styles.otpBanner}>
                            <div>
                              <strong>Sandbox SMS:</strong> Your {walletLabel} 6-digit verification
                              code is:
                            </div>
                            <span className={styles.otpCode}>{sandboxOtp}</span>
                          </div>
                        )}
                        <div className="field">
                          <label htmlFor="mfs-otp">Enter 6-Digit OTP</label>
                          <input
                            id="mfs-otp"
                            type="text"
                            inputMode="numeric"
                            required
                            maxLength={6}
                            value={otpInput}
                            onChange={(e) =>
                              setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))
                            }
                            placeholder="6-digit code"
                            className="input"
                          />
                        </div>
                        <div className={styles.actionRow}>
                          <button type="submit" disabled={processing} className="btn btn-primary">
                            {processing ? 'Verifying...' : 'Verify OTP'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setMobileStep('number')}
                            className="btn btn-secondary btn-sm"
                          >
                            Change Number
                          </button>
                        </div>
                      </form>
                    )}

                    {mobileStep === 'pin' && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleConfirmPayment('success');
                        }}
                      >
                        <div className="alert alert-success" style={{ fontSize: '0.84rem' }}>
                          OTP verified for <strong>{mobileNumber}</strong>. Enter your {walletLabel}{' '}
                          PIN to authorize <strong>{formatCurrency(order.totalAmount)}</strong>.
                        </div>
                        <div className="field">
                          <label htmlFor="mfs-pin">
                            <KeyRound size={13} style={{ display: 'inline', marginRight: '4px' }} />
                            {walletLabel} PIN (4–5 digits)
                          </label>
                          <input
                            id="mfs-pin"
                            type="password"
                            inputMode="numeric"
                            required
                            minLength={4}
                            maxLength={5}
                            value={pinInput}
                            onChange={(e) =>
                              setPinInput(e.target.value.replace(/\D/g, '').slice(0, 5))
                            }
                            placeholder="••••"
                            className="input"
                          />
                        </div>
                        <div className={styles.actionRow}>
                          <button type="submit" disabled={processing} className="btn btn-primary">
                            {processing
                              ? 'Authorizing...'
                              : `Confirm ${walletLabel} Pay · ${formatCurrency(order.totalAmount)}`}
                          </button>
                          <button
                            type="button"
                            disabled={processing}
                            onClick={() => handleConfirmPayment('failure')}
                            className="btn btn-danger btn-sm"
                          >
                            Simulate Failure
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {method === 'card' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleConfirmPayment('success');
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '12px',
                      }}
                    >
                      <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                        Visa, Mastercard &amp; Amex (SSLCommerz Sandbox)
                      </span>
                      <button
                        type="button"
                        onClick={fillDemoCard}
                        className="btn btn-secondary btn-sm"
                      >
                        Fill Test Card
                      </button>
                    </div>

                    <div className="field">
                      <label htmlFor="card-number">Card Number</label>
                      <input
                        id="card-number"
                        type="text"
                        inputMode="numeric"
                        required
                        value={cardNumber}
                        onChange={(e) => setCardNumber(formatCardNumberInput(e.target.value))}
                        placeholder="4242 4242 4242 4242"
                        className="input"
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="card-holder">Cardholder Name</label>
                      <input
                        id="card-holder"
                        type="text"
                        required
                        value={cardHolder}
                        onChange={(e) => setCardHolder(e.target.value)}
                        placeholder="AMINA RAHMAN"
                        className="input"
                      />
                    </div>

                    <div className={styles.cardGrid}>
                      <div className="field">
                        <label htmlFor="card-expiry">Expiry (MM/YY)</label>
                        <input
                          id="card-expiry"
                          type="text"
                          inputMode="numeric"
                          required
                          maxLength={5}
                          value={expiry}
                          onChange={(e) => setExpiry(formatExpiryInput(e.target.value))}
                          placeholder="12/28"
                          className="input"
                        />
                      </div>

                      <div className="field">
                        <label htmlFor="card-cvv">CVV / CVC</label>
                        <input
                          id="card-cvv"
                          type="password"
                          inputMode="numeric"
                          required
                          maxLength={4}
                          value={cvv}
                          onChange={(e) => setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          placeholder="123"
                          className="input"
                        />
                      </div>
                    </div>

                    <div className={styles.actionRow}>
                      <button type="submit" disabled={processing} className="btn btn-primary">
                        {processing
                          ? 'Processing Card...'
                          : `Pay ${formatCurrency(order.totalAmount)}`}
                      </button>
                      <button
                        type="button"
                        disabled={processing}
                        onClick={() => handleConfirmPayment('failure')}
                        className="btn btn-danger btn-sm"
                      >
                        Simulate Declined Card
                      </button>
                    </div>
                  </form>
                )}

                {method === 'cod' && (
                  <div>
                    <p style={{ marginTop: 0, color: 'var(--text-muted)', fontSize: '0.92rem' }}>
                      Confirm your order now and pay{' '}
                      <strong>{formatCurrency(order.totalAmount)}</strong> in cash to the rider when
                      your food arrives.
                    </p>
                    <div className={styles.actionRow}>
                      <button
                        type="button"
                        disabled={processing}
                        onClick={() => handleConfirmPayment('success')}
                        className="btn btn-primary"
                      >
                        {processing ? 'Confirming...' : 'Confirm Cash on Delivery'}
                      </button>
                    </div>
                  </div>
                )}

                <div
                  style={{
                    marginTop: '20px',
                    paddingTop: '14px',
                    borderTop: '1px solid var(--border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '10px',
                    fontSize: '0.8rem',
                    color: 'var(--text-muted)',
                  }}
                >
                  <span>No real money is charged. PIN &amp; CVV are never stored.</span>
                  <Link href={`/orders/${order._id}`} className="text-link">
                    View order page
                  </Link>
                </div>
              </>
            )}
          </div>
        </section>

        <aside className="card">
          <h2 style={{ margin: '0 0 16px', fontSize: '1.08rem', fontWeight: 600 }}>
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
