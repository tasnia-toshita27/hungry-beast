'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Minus, Plus, ShoppingBag, Star } from 'lucide-react';
import { api } from '@/lib/api';
import { useRealtimeEvents } from '@/lib/useRealtimeEvents';
import { useCart } from '@/context/CartContext';
import { formatCurrency, formatDateTime } from '@/lib/format';
import styles from './foodDetail.module.css';

export default function FoodDetailPage() {
  const params = useParams();
  const foodId = params?.id;
  const { addItem } = useCart();

  const [food, setFood] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!foodId) return;
    let active = true;

    async function loadDetail() {
      setLoading(true);
      setError('');
      try {
        const res = await api.get(`/foods/${foodId}`);
        if (active) {
          setFood(res.food);
          setReviews(res.reviews || []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Food item not found.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDetail();
    return () => {
      active = false;
    };
  }, [foodId]);

  useRealtimeEvents({
    onStockUpdate: ({ updates = [] }) => {
      const match = updates.find((u) => u._id === foodId);
      if (!match) return;
      setFood((prev) => (prev ? { ...prev, ...match } : prev));
      if (typeof match.stock === 'number' && match.stock > 0) {
        setQuantity((q) => Math.min(q, match.stock));
      }
    },
  });

  const stock = typeof food?.stock === 'number' ? food.stock : null;
  const isOutOfStock = !food?.isAvailable || (stock !== null && stock <= 0);

  function handleAddToCart() {
    if (!food || isOutOfStock) return;
    const safeQty = stock !== null ? Math.min(quantity, stock) : quantity;
    addItem(food, safeQty);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1500);
  }

  if (loading) {
    return <p className="page-subtitle">Loading dish details...</p>;
  }

  if (error || !food) {
    return (
      <div className="empty-state">
        <h3>Dish not found</h3>
        <p>{error || 'This item may have been removed.'}</p>
        <Link href="/menu" className="btn btn-secondary">
          Back to Menu
        </Link>
      </div>
    );
  }

  return (
    <div>
      <Link href="/menu" className={styles.backLink} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
        <ArrowLeft size={15} /> Back to Menu
      </Link>

      <div className={styles.topGrid}>
        <div className={styles.imageCard}>
          <img src={food.image} alt={food.name} className={styles.image} />
        </div>

        <div>
          <div className={styles.metaRow}>
            <span>{food.restaurantName}</span>
            <span>·</span>
            <span>{food.category}</span>
            <span>·</span>
            <span>{food.prepTimeMinutes} min prep</span>
          </div>

          <h1 className={styles.title}>{food.name}</h1>

          <div className={styles.priceRow}>
            <span className={styles.price}>{formatCurrency(food.price)}</span>
            <span className={`status-pill ${isOutOfStock ? 'status-failed' : 'status-paid'}`}>
              {isOutOfStock
                ? 'Stock Out'
                : stock !== null
                  ? `In Stock (${stock} left)`
                  : 'Available'}
            </span>
            <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              {food.ratingCount > 0 ? (
                <>
                  <Star size={14} fill="var(--accent)" color="var(--accent)" />
                  <span>
                    {food.ratingAvg} ({food.ratingCount} {food.ratingCount === 1 ? 'review' : 'reviews'})
                  </span>
                </>
              ) : (
                'No ratings yet'
              )}
            </span>
          </div>

          <p className={styles.description}>{food.description}</p>

          <div className={styles.actionsRow}>
            <div className={styles.qtyControl} aria-label="Quantity selector">
              <button
                type="button"
                className={styles.qtyBtn}
                disabled={isOutOfStock || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
              >
                <Minus size={14} />
              </button>
              <span className={styles.qtyVal}>{isOutOfStock ? 0 : quantity}</span>
              <button
                type="button"
                className={styles.qtyBtn}
                disabled={isOutOfStock || (stock !== null && quantity >= stock)}
                onClick={() =>
                  setQuantity((q) => (stock !== null ? Math.min(stock, q + 1) : q + 1))
                }
                aria-label="Increase quantity"
              >
                <Plus size={14} />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={isOutOfStock}
              className="btn btn-primary"
            >
              <ShoppingBag size={15} />
              {isOutOfStock
                ? 'Stock Out'
                : addedFeedback
                  ? 'Added to Cart'
                  : `Add to Cart · ${formatCurrency(food.price * quantity)}`}
            </button>

            <Link href="/cart" className="btn btn-secondary">
              View Cart
            </Link>
          </div>
        </div>
      </div>

      <section className={styles.reviewsSection}>
        <div className="section-heading">
          <h2>Customer Reviews ({reviews.length})</h2>
        </div>

        {reviews.length === 0 ? (
          <div className="card">
            <p style={{ margin: 0, color: 'var(--text-muted)' }}>
              No reviews yet. Order and receive this dish to be the first to leave a rating.
            </p>
          </div>
        ) : (
          <div className={styles.reviewList}>
            {reviews.map((review) => (
              <article key={review._id} className={styles.reviewCard}>
                <div className={styles.reviewHeader}>
                  <span className={styles.reviewerName}>{review.customerName}</span>
                  <span className={styles.reviewDate}>{formatDateTime(review.createdAt)}</span>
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
                {review.comment && <p className={styles.reviewComment}>{review.comment}</p>}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
