'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useRealtimeEvents } from '@/lib/useRealtimeEvents';
import FoodCard from '@/components/FoodCard';
import styles from './page.module.css';

const DEFAULT_CATEGORIES = ['All', 'Burgers', 'Pizza', 'Rice & Bowls', 'Desserts', 'Drinks'];

export default function HomePage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [foods, setFoods] = useState([]);
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadHomeData() {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        if (activeCategory !== 'All') {
          params.set('category', activeCategory);
        } else {
          params.set('featured', 'true');
        }

        const [foodsRes, offersRes] = await Promise.all([
          api.get(`/foods?${params.toString()}`),
          api.get('/offers'),
        ]);

        if (active) {
          setFoods(foodsRes.foods || []);
          setOffers(offersRes.offers || []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load menu items. Ensure the backend server is running.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadHomeData();
    return () => {
      active = false;
    };
  }, [activeCategory]);

  useRealtimeEvents({
    onStockUpdate: ({ updates = [] }) => {
      const map = new Map(updates.map((u) => [u._id, u]));
      setFoods((prev) =>
        prev.map((food) => (map.has(food._id) ? { ...food, ...map.get(food._id) } : food))
      );
    },
    onFoodCreated: ({ food }) => {
      if (!food) return;
      if (activeCategory === 'All' && !food.isFeatured) return;
      if (activeCategory !== 'All' && food.category !== activeCategory) return;
      setFoods((prev) => (prev.some((f) => f._id === food._id) ? prev : [food, ...prev]));
    },
    onFoodDeleted: ({ foodId }) => {
      setFoods((prev) => prev.filter((f) => f._id !== foodId));
    },
  });

  function handleSearchSubmit(e) {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      router.push(`/menu?search=${encodeURIComponent(trimmed)}`);
    } else {
      router.push('/menu');
    }
  }

  return (
    <div>
      <section className={styles.hero}>
        <div className={styles.eyebrow}>Local Kitchens, Delivered Fresh</div>
        <h1 className={styles.heroTitle}>Thoughtful meals from neighborhood favorites.</h1>
        <p className={styles.heroSubtitle}>
          Browse curated burgers, sourdough pizzas, rice bowls, desserts, and cold brews—prepared to
          order and tracked step by step to your door.
        </p>

        <form onSubmit={handleSearchSubmit} className={styles.searchForm}>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search dishes, cuisines, or restaurants..."
            className="input"
            aria-label="Search food"
          />
          <button type="submit" className="btn btn-primary">
            Search Food
          </button>
        </form>

        <div className={styles.chips} role="tablist" aria-label="Food categories">
          {DEFAULT_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setActiveCategory(category)}
              className={`${styles.chip} ${activeCategory === category ? styles.chipActive : ''}`}
            >
              {category}
            </button>
          ))}
        </div>
      </section>

      {offers.length > 0 && (
        <section className={styles.promoBanner} aria-label="Active promo offers">
          <div>
            <h2 className={styles.promoTitle}>Active Promo Codes</h2>
            <p className={styles.promoDesc}>
              Apply at checkout to save on your order. {offers[0].description}
            </p>
          </div>
          <div className={styles.promoCodes}>
            {offers.map((offer) => (
              <span key={offer._id} className={styles.promoCode} title={offer.description}>
                {offer.code}
              </span>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="section-heading">
          <h2>{activeCategory === 'All' ? 'Featured Dishes' : activeCategory}</h2>
          <Link href="/menu" className="text-link">
            View full menu →
          </Link>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <p className="page-subtitle">Loading dishes...</p>
        ) : foods.length === 0 ? (
          <div className="empty-state">
            <h3>No dishes found</h3>
            <p>Try selecting a different category or explore the full menu.</p>
            <Link href="/menu" className="btn btn-secondary">
              Browse Menu
            </Link>
          </div>
        ) : (
          <div className="food-grid">
            {foods.map((food) => (
              <FoodCard key={food._id} food={food} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
