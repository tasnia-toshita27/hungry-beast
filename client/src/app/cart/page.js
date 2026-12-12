'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useRealtimeEvents } from '@/lib/useRealtimeEvents';
import { useCart } from '@/context/CartContext';
import { formatCurrency } from '@/lib/format';
import styles from './cart.module.css';

const ESTIMATED_DELIVERY_FEE = 45;

export default function CartPage() {
  const { items, hydrated, subtotal, updateQuantity, removeItem, clearCart } = useCart();
  const [stockMap, setStockMap] = useState({});

  useEffect(() => {
    if (!hydrated || items.length === 0) return;
    let active = true;

    async function loadLiveStock() {
      try {
        const res = await api.get('/foods');
        if (!active) return;
        const map = {};
        (res.foods || []).forEach((f) => {
          map[f._id] = { stock: Number(f.stock) || 0, isAvailable: Boolean(f.isAvailable) };
        });
        setStockMap(map);
      } catch {
        // fallback gracefully if offline
      }
    }

    loadLiveStock();
    return () => {
      active = false;
    };
  }, [hydrated, items.length]);

  useRealtimeEvents({
    onStockUpdate: ({ updates = [] }) => {
      setStockMap((prev) => {
        const next = { ...prev };
        updates.forEach((u) => {
          next[u._id] = { stock: Number(u.stock) || 0, isAvailable: Boolean(u.isAvailable) };
        });
        return next;
      });
    },
  });

  if (!hydrated) {
    return <p className="page-subtitle">Loading cart...</p>;
  }

  const hasStockIssue = items.some((item) => {
    const live = stockMap[item.foodId];
    if (!live) return false;
    return !live.isAvailable || live.stock <= 0 || item.quantity > live.stock;
  });

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Shopping Cart</h1>
        <p className="page-subtitle">Review your selected dishes and live stock availability before checkout.</p>
      </div>

      {items.length === 0 ? (
        <div className="empty-state">
          <h3>Your cart is empty</h3>
          <p>Add dishes from the menu to start an order.</p>
          <Link href="/menu" className="btn btn-primary">
            Browse Menu
          </Link>
        </div>
      ) : (
        <>
          {hasStockIssue && (
            <div className="alert alert-error">
              One or more items in your cart exceed current live stock or are Stock Out. Please
              adjust quantities before checking out.
            </div>
          )}

          <div className={styles.layout}>
            <div>
              <div className={styles.itemList}>
                {items.map((item) => {
                  const live = stockMap[item.foodId];
                  const liveStock = live ? live.stock : null;
                  const outOfStock = live ? !live.isAvailable || live.stock <= 0 : false;
                  const overStock = liveStock !== null && !outOfStock && item.quantity > liveStock;

                  return (
                    <div key={item.foodId} className={styles.itemCard}>
                      <img src={item.image} alt={item.name} className={styles.thumb} />

                      <div className={styles.info}>
                        <Link href={`/foods/${item.foodId}`} className={styles.itemName}>
                          {item.name}
                        </Link>
                        <div className={styles.itemMeta}>
                          {item.restaurantName} · {formatCurrency(item.price)} each
                          {liveStock !== null && (
                            <>
                              {' · '}
                              <span
                                style={{
                                  color: outOfStock
                                    ? 'var(--danger)'
                                    : overStock || liveStock <= 3
                                      ? 'var(--warning)'
                                      : 'var(--success)',
                                  fontWeight: 500,
                                }}
                              >
                                {outOfStock ? 'Stock Out' : `${liveStock} in stock`}
                              </span>
                            </>
                          )}
                        </div>
                        {overStock && (
                          <div style={{ fontSize: '0.8rem', color: 'var(--danger)', marginTop: '4px' }}>
                            Only {liveStock} available right now — reduce quantity to proceed.
                          </div>
                        )}
                      </div>

                      <div className={styles.controls}>
                        <div className={styles.qtyBox}>
                          <button
                            type="button"
                            className={styles.qtyBtn}
                            onClick={() => updateQuantity(item.foodId, item.quantity - 1)}
                            aria-label={`Decrease quantity of ${item.name}`}
                          >
                            −
                          </button>
                          <span className={styles.qtyVal}>{item.quantity}</span>
                          <button
                            type="button"
                            className={styles.qtyBtn}
                            disabled={outOfStock || (liveStock !== null && item.quantity >= liveStock)}
                            onClick={() => updateQuantity(item.foodId, item.quantity + 1)}
                            aria-label={`Increase quantity of ${item.name}`}
                          >
                            +
                          </button>
                        </div>

                        <span className={styles.linePrice}>
                          {formatCurrency(item.price * item.quantity)}
                        </span>

                        <button
                          type="button"
                          onClick={() => removeItem(item.foodId)}
                          className="btn btn-ghost btn-sm"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'space-between' }}>
                <Link href="/menu" className="btn btn-secondary btn-sm">
                  ← Continue Browsing
                </Link>
                <button type="button" onClick={clearCart} className="btn btn-ghost btn-sm">
                  Clear Cart
                </button>
              </div>
            </div>

            <aside className="card">
              <h2 style={{ margin: '0 0 18px', fontSize: '1.1rem', fontWeight: 600 }}>
                Order Summary
              </h2>
              <div className={styles.summaryRow}>
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className={styles.summaryRow}>
                <span>Delivery fee</span>
                <span>{formatCurrency(ESTIMATED_DELIVERY_FEE)}</span>
              </div>
              <div className={styles.summaryTotal}>
                <span>Estimated Total</span>
                <span>{formatCurrency(subtotal + ESTIMATED_DELIVERY_FEE)}</span>
              </div>
              {hasStockIssue ? (
                <button type="button" disabled className="btn btn-primary btn-full">
                  Adjust Stock to Checkout
                </button>
              ) : (
                <Link href="/checkout" className="btn btn-primary btn-full">
                  Proceed to Checkout
                </Link>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
