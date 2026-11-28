'use client';

import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import { formatCurrency } from '@/lib/format';
import styles from './cart.module.css';

const ESTIMATED_DELIVERY_FEE = 45;

export default function CartPage() {
  const { items, hydrated, subtotal, updateQuantity, removeItem, clearCart } = useCart();

  if (!hydrated) {
    return <p className="page-subtitle">Loading cart...</p>;
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Shopping Cart</h1>
        <p className="page-subtitle">Review your selected dishes before heading to checkout.</p>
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
        <div className={styles.layout}>
          <div>
            <div className={styles.itemList}>
              {items.map((item) => (
                <div key={item.foodId} className={styles.itemCard}>
                  <img src={item.image} alt={item.name} className={styles.thumb} />

                  <div className={styles.info}>
                    <Link href={`/foods/${item.foodId}`} className={styles.itemName}>
                      {item.name}
                    </Link>
                    <div className={styles.itemMeta}>
                      {item.restaurantName} · {formatCurrency(item.price)} each
                    </div>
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
              ))}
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
            <Link href="/checkout" className="btn btn-primary btn-full">
              Proceed to Checkout
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
