'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, Clock, Plus, Star } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatCurrency } from '@/lib/format';
import styles from './FoodCard.module.css';

export default function FoodCard({ food }) {
  const { items, addItem } = useCart();
  const [added, setAdded] = useState(false);

  const stock = typeof food.stock === 'number' ? food.stock : null;
  const isOutOfStock = !food.isAvailable || (stock !== null && stock <= 0);
  const isLowStock = !isOutOfStock && stock !== null && stock <= 3;

  const inCartQty = items.find((item) => item.foodId === food._id)?.quantity || 0;
  const maxReached = stock !== null && inCartQty >= stock;

  function handleAdd() {
    if (isOutOfStock || maxReached) return;
    addItem(food, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1100);
  }

  return (
    <article className={styles.card}>
      <Link href={`/foods/${food._id}`} className={styles.imageWrap}>
        <img
          src={food.image}
          alt={food.name}
          className={`${styles.image} ${isOutOfStock ? styles.imageMuted : ''}`}
        />
        {isOutOfStock ? (
          <span className={styles.stockBadge}>Stock Out</span>
        ) : isLowStock ? (
          <span className={styles.lowStockBadge}>Only {stock} left</span>
        ) : stock !== null ? (
          <span className={styles.inStockBadge}>{stock} in stock</span>
        ) : null}

        {food.prepTimeMinutes && (
          <span className={styles.prepBadge}>
            <Clock size={11} /> {food.prepTimeMinutes}m
          </span>
        )}
      </Link>

      <div className={styles.body}>
        <div className={styles.meta}>
          <span>{food.restaurantName}</span>
          <span className={styles.rating}>
            {food.ratingCount > 0 ? (
              <>
                <Star size={12} fill="var(--accent)" color="var(--accent)" />
                <span>
                  {food.ratingAvg} ({food.ratingCount})
                </span>
              </>
            ) : (
              'New'
            )}
          </span>
        </div>

        <Link href={`/foods/${food._id}`} className={styles.title}>
          {food.name}
        </Link>

        <p className={styles.description}>{food.description}</p>

        <div className={styles.footer}>
          <span className={styles.price}>{formatCurrency(food.price)}</span>
          <button
            type="button"
            onClick={handleAdd}
            disabled={isOutOfStock || maxReached}
            className={`btn btn-sm ${
              isOutOfStock ? 'btn-secondary' : added || maxReached ? 'btn-secondary' : 'btn-primary'
            }`}
          >
            {isOutOfStock ? (
              'Stock Out'
            ) : maxReached ? (
              'Max in Cart'
            ) : added ? (
              <>
                <Check size={14} /> Added
              </>
            ) : (
              <>
                <Plus size={14} /> Add
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
