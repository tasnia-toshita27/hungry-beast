'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LocateFixed, MapPin } from 'lucide-react';
import { api } from '@/lib/api';
import { useRealtimeEvents } from '@/lib/useRealtimeEvents';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { reverseGeocode } from '@/lib/geo';
import { formatCurrency, formatPromoExpiry, isPromoEndingSoon } from '@/lib/format';
import LeafletMap from '@/components/LeafletMap';
import styles from './checkout.module.css';

const DELIVERY_FEE = 45;

export default function CheckoutPage() {
  const router = useRouter();
  const { user, loading: authLoading, isAuthenticated } = useAuth();
  const { items, hydrated, subtotal, clearCart } = useCart();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('Dhaka');
  const [notes, setNotes] = useState('');
  const [pinnedLocation, setPinnedLocation] = useState(null);
  const [showGeoAsk, setShowGeoAsk] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoMessage, setGeoMessage] = useState('');

  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoFeedback, setPromoFeedback] = useState({ type: '', text: '' });
  const [validatingPromo, setValidatingPromo] = useState(false);
  const [availableOffers, setAvailableOffers] = useState([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setFullName((prev) => prev || user.name || '');
      setPhone((prev) => prev || user.phone || '');
      setStreet((prev) => prev || user.defaultAddress || '');
      if (user.city) setCity((prev) => (prev === 'Dhaka' ? user.city : prev));
    }
  }, [user]);

  async function loadOffers() {
    try {
      const res = await api.get('/offers');
      setAvailableOffers(res.offers || []);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadOffers();
  }, []);

  useEffect(() => {
    if (availableOffers.length === 0) return undefined;
    const hasSubHour = availableOffers.some(
      (o) => new Date(o.expiresAt).getTime() - Date.now() < 60 * 60 * 1000
    );
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, hasSubHour ? 1000 : 15000);
    return () => clearInterval(interval);
  }, [availableOffers]);

  useRealtimeEvents({
    onOffersUpdated: () => {
      loadOffers();
    },
  });

  if (!hydrated || authLoading) {
    return <p className="page-subtitle">Preparing checkout...</p>;
  }

  if (!isAuthenticated) {
    return (
      <div className="empty-state">
        <h3>Log in to complete your order</h3>
        <p>Please sign in with a customer account to enter your delivery address and place an order.</p>
        <Link href="/login" className="btn btn-primary">
          Go to Login
        </Link>
      </div>
    );
  }

  if (user.role !== 'customer') {
    return (
      <div className="empty-state">
        <h3>Customer account required</h3>
        <p>
          You are currently signed in as <strong>{user.role.replace('_', ' ')}</strong>. Switch to
          a customer account to place food orders.
        </p>
        <Link href="/login" className="btn btn-secondary">
          Switch Account
        </Link>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="empty-state">
        <h3>Your cart is empty</h3>
        <p>Add some dishes before proceeding to checkout.</p>
        <Link href="/menu" className="btn btn-primary">
          Browse Menu
        </Link>
      </div>
    );
  }

  const discount = appliedPromo ? appliedPromo.discount : 0;
  const totalAmount = Math.max(0, subtotal - discount + DELIVERY_FEE);

  async function handleApplyPromo(codeOverride) {
    const codeToApply = (typeof codeOverride === 'string' ? codeOverride : promoInput).trim();
    setPromoFeedback({ type: '', text: '' });
    if (!codeToApply) {
      setPromoFeedback({ type: 'error', text: 'Enter a promo code first.' });
      return;
    }

    setPromoInput(codeToApply.toUpperCase());
    setValidatingPromo(true);
    try {
      const res = await api.post('/offers/validate', {
        code: codeToApply,
        subtotal,
      });
      setAppliedPromo({ code: res.code, discount: res.discount, title: res.title });
      setPromoFeedback({ type: 'success', text: res.message });
    } catch (err) {
      setAppliedPromo(null);
      setPromoFeedback({ type: 'error', text: err.message || 'Invalid promo code.' });
    } finally {
      setValidatingPromo(false);
    }
  }

  function handleRemovePromo() {
    setAppliedPromo(null);
    setPromoInput('');
    setPromoFeedback({ type: '', text: '' });
  }

  async function handlePinSelected(coords) {
    setPinnedLocation(coords);
    setGeoMessage(`Pinned location: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`);
    const geo = await reverseGeocode(coords.lat, coords.lng);
    if (geo) {
      if (geo.street) setStreet(geo.street);
      if (geo.city) setCity(geo.city);
    }
  }

  function handleAllowCurrentLocation() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setShowGeoAsk(false);
        setLocating(false);
        await handlePinSelected(coords);
      },
      (geoErr) => {
        setError(
          geoErr.code === 1
            ? 'Location permission denied. You can still click directly on the map to place your delivery pin.'
            : 'Unable to fetch GPS location. Click on the map to pin your address.'
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handlePlaceOrder(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const payload = {
        items: items.map((item) => ({
          foodId: item.foodId,
          quantity: item.quantity,
        })),
        deliveryAddress: {
          fullName,
          phone,
          street,
          city,
          notes,
          lat: pinnedLocation?.lat ?? null,
          lng: pinnedLocation?.lng ?? null,
        },
        promoCode: appliedPromo ? appliedPromo.code : '',
      };

      const res = await api.post('/orders', payload);
      clearCart();
      router.push(`/checkout/pay/${res.order._id}`);
    } catch (err) {
      setError(err.message || 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Checkout</h1>
        <p className="page-subtitle">
          Enter your delivery details and apply a promo code. Totals are verified server-side.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className={styles.layout}>
        <form id="checkout-form" onSubmit={handlePlaceOrder} className="card">
          <h2 style={{ margin: '0 0 20px', fontSize: '1.15rem', fontWeight: 600 }}>
            Delivery Address
          </h2>

          <div className={styles.rowTwo}>
            <div className="field">
              <label htmlFor="fullName">Full name</label>
              <input
                id="fullName"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Amina Rahman"
                className="input"
              />
            </div>

            <div className="field">
              <label htmlFor="phone">Phone number</label>
              <input
                id="phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+880 1711-000101"
                className="input"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="street">Street address & apartment</label>
            <input
              id="street"
              type="text"
              required
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder="House 14, Road 7, Dhanmondi"
              className="input"
            />
          </div>

          <div className="field">
            <label htmlFor="city">City</label>
            <input
              id="city"
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Dhaka"
              className="input"
            />
          </div>

          <div className="field">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <MapPin size={14} color="var(--accent)" />
                Precise Delivery Location (for Rider &amp; Kitchen)
              </label>
              <button
                type="button"
                disabled={locating}
                onClick={() => (pinnedLocation ? handleAllowCurrentLocation() : setShowGeoAsk(true))}
                className="btn btn-secondary btn-sm"
              >
                <LocateFixed size={14} />
                <span>{locating ? 'Locating...' : 'Use My Current Location'}</span>
              </button>
            </div>

            {showGeoAsk && (
              <div className="alert alert-info" style={{ marginTop: '8px', marginBottom: '8px' }}>
                <div style={{ marginBottom: '8px' }}>
                  <strong>Permission Required:</strong> Allow HungryBeast to access your browser GPS
                  so your exact location is shared with your delivery rider and restaurant.
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={handleAllowCurrentLocation}
                    className="btn btn-primary btn-sm"
                  >
                    Allow Location
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowGeoAsk(false)}
                    className="btn btn-secondary btn-sm"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <LeafletMap
              height={230}
              pickerMode={true}
              pickedLocation={pinnedLocation}
              onPickLocation={handlePinSelected}
            />
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {geoMessage ||
                'Click anywhere on the map or drag the pin to share your exact drop-off spot.'}
            </span>
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="notes">Delivery notes (optional)</label>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Gate code, call upon arrival, leave at reception..."
              className="textarea"
            />
          </div>
        </form>

        <aside className="card">
          <h2 style={{ margin: '0 0 18px', fontSize: '1.15rem', fontWeight: 600 }}>
            Order Summary
          </h2>

          <div className={styles.itemSummaryList}>
            {items.map((item) => (
              <div key={item.foodId} className={styles.itemRow}>
                <span>
                  {item.name} <span className={styles.itemQty}>× {item.quantity}</span>
                </span>
                <span>{formatCurrency(item.price * item.quantity)}</span>
              </div>
            ))}
          </div>

          <div className={styles.promoForm}>
            <input
              type="text"
              value={promoInput}
              onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
              placeholder="Promo code (e.g. WELCOME10)"
              className="input"
              disabled={Boolean(appliedPromo)}
              aria-label="Promo code"
            />
            {appliedPromo ? (
              <button type="button" onClick={handleRemovePromo} className="btn btn-secondary">
                Remove
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleApplyPromo()}
                disabled={validatingPromo}
                className="btn btn-secondary"
              >
                {validatingPromo ? '...' : 'Apply'}
              </button>
            )}
          </div>

          {(() => {
            const rankedOffers = [...availableOffers]
              .filter((o) => new Date(o.expiresAt).getTime() > nowMs)
              .sort((a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime());

            if (rankedOffers.length === 0) return null;

            return (
              <div>
                <p className={styles.promoHint}>
                  {appliedPromo
                    ? `1 promo code applied (${appliedPromo.code}). Deselect it to choose a different offer.`
                    : 'Available offers (shortest time first — select 1 promo code):'}
                </p>
                <div className={styles.offerList}>
                  {rankedOffers.map((offer, idx) => {
                    const urgent = isPromoEndingSoon(offer.expiresAt, nowMs);
                    const highlight = urgent || idx === 0;
                    const isApplied = appliedPromo?.code === offer.code;
                    const isLockedByAnother = Boolean(appliedPromo) && !isApplied;
                    const meetsMin = subtotal >= offer.minOrderAmount;

                    return (
                      <div
                        key={offer._id}
                        aria-disabled={isLockedByAnother ? 'true' : undefined}
                        className={`${styles.offerItem} ${
                          isApplied
                            ? styles.offerItemSelected
                            : highlight
                              ? styles.offerItemUrgent
                              : ''
                        } ${isLockedByAnother ? styles.offerItemLocked : ''}`}
                      >
                        <div>
                          <div className={styles.offerCodeRow}>
                            <span className={styles.offerCode}>{offer.code}</span>
                            {isApplied ? (
                              <span className="status-pill status-paid">Applied</span>
                            ) : (
                              urgent && <span className={styles.offerUrgentPill}>Ending Soon</span>
                            )}
                            <span style={{ fontSize: '0.78rem', fontWeight: 500 }}>
                              {offer.title}
                            </span>
                          </div>
                          <div className={styles.offerMeta}>
                            <span className={highlight && !isApplied ? styles.offerTimerUrgent : ''}>
                              {formatPromoExpiry(offer.expiresAt, nowMs)}
                            </span>
                            {' · '}Min {formatCurrency(offer.minOrderAmount)}
                          </div>
                        </div>

                        {isApplied ? (
                          <button
                            type="button"
                            onClick={handleRemovePromo}
                            className="btn btn-secondary btn-sm"
                          >
                            Deselect
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={validatingPromo || isLockedByAnother || !meetsMin}
                            onClick={() => handleApplyPromo(offer.code)}
                            className="btn btn-secondary btn-sm"
                          >
                            {isLockedByAnother
                              ? 'Unavailable'
                              : meetsMin
                                ? 'Apply'
                                : `Min ৳${offer.minOrderAmount}`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {promoFeedback.text && (
            <div
              className={`alert ${
                promoFeedback.type === 'success' ? 'alert-success' : 'alert-error'
              }`}
            >
              {promoFeedback.text}
            </div>
          )}

          <div className={styles.summaryRow}>
            <span>Subtotal</span>
            <span>{formatCurrency(subtotal)}</span>
          </div>
          {discount > 0 && (
            <div className={`${styles.summaryRow} ${styles.discountRow}`}>
              <span>Discount ({appliedPromo.code})</span>
              <span>−{formatCurrency(discount)}</span>
            </div>
          )}
          <div className={styles.summaryRow}>
            <span>Delivery fee</span>
            <span>{formatCurrency(DELIVERY_FEE)}</span>
          </div>

          <div className={styles.totalRow}>
            <span>Total</span>
            <span>{formatCurrency(totalAmount)}</span>
          </div>

          <button
            type="submit"
            form="checkout-form"
            disabled={submitting}
            className="btn btn-primary btn-full"
          >
            {submitting ? 'Creating order...' : 'Continue to Payment'}
          </button>
        </aside>
      </div>
    </div>
  );
}
