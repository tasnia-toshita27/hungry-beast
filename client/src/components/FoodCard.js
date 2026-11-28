'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import { formatCurrency } from '@/lib/format';
import styles from './FoodCard.module.css';

export default function FoodCard({ food }) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);

  function handleAdd() {
    addItem(food, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1100);
  }

  return (
    <article className={styles.card}>
      <Link href={`/foods/${food._id}`} className={styles.imageWrap}>
        <img src={food.image} alt={food.name} className={styles.image} />
      </Link>

      <div className={styles.body}>
        <div className={styles.meta}>
          <span>{food.restaurantName}</span>
          <span className={styles.rating}>
            {food.ratingCount > 0 ? `★ ${food.ratingAvg} (${food.ratingCount})` : 'New'}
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
            disabled={!food.isAvailable}
            className={`btn btn-sm ${added ? 'btn-secondary' : 'btn-primary'}`}
          >
            {!food.isAvailable ? 'Unavailable' : added ? 'Added' : 'Add to Cart'}
          </button>
        </div>
      </div>
    </article>
  );
}
