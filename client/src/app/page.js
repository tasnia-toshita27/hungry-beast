'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useRealtimeEvents } from '@/lib/useRealtimeEvents';
import {
  formatCurrency,
  formatDateTime,
  formatPromoExpiry,
  isPromoEndingSoon,
} from '@/lib/format';
import FoodCard from '@/components/FoodCard';
import styles from './page.module.css';

const DEFAULT_CATEGORIES = ['All', 'Burgers', 'Pizza', 'Rice & Bowls', 'Desserts', 'Drinks'];

export default function HomePage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [foods, setFoods] = useState([]);
  const [offers, setOffers] = useState([]);
  const [copiedCode, setCopiedCode] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function refreshOffers() {
    try {
      const offersRes = await api.get('/offers');
      setOffers(offersRes.offers || []);
    } catch {
      // ignore background refresh error
    }
  }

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

  // Live countdown ticker (1s when any promo has < 1 hour left, otherwise 15s)
  useEffect(() => {
    if (offers.length === 0) return undefined;
    const hasSubHour = offers.some(
      (o) => new Date(o.expiresAt).getTime() - Date.now() < 60 * 60 * 1000
    );
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, hasSubHour ? 1000 : 15000);
    return () => clearInterval(interval);
  }, [offers]);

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
    onOffersUpdated: () => {
      refreshOffers();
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

  function handleCopyCode(code) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    setTimeout(() => {
      setCopiedCode((curr) => (curr === code ? '' : curr));
    }, 1500);
  }

  // Filter out expired offers and rank soonest-expiring first
  const activeRankedOffers = [...offers]
    .filter((o) => new Date(o.expiresAt).getTime() > nowMs)
    .sort((a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime());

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

      {activeRankedOffers.length > 0 && (
        <section className={styles.promoSection} aria-label="Active promo offers">
          <div className={styles.promoHeader}>
            <h2>Active Promo Codes</h2>
            <span className={styles.promoSub}>Ranked by shortest time left · Click to copy</span>
          </div>

          <div className={styles.promoGrid}>
            {activeRankedOffers.map((offer, index) => {
              const urgent = isPromoEndingSoon(offer.expiresAt, nowMs);
              const isShortest = index === 0;
              const highlight = urgent || isShortest;

              return (
                <button
                  key={offer._id}
                  type="button"
                  onClick={() => handleCopyCode(offer.code)}
                  className={`${styles.promoCard} ${highlight ? styles.promoCardUrgent : ''}`}
                  title={`Expires ${formatDateTime(offer.expiresAt)}`}
                >
                  <div>
                    <div className={styles.promoTop}>
                      <span className={styles.promoCode}>{offer.code}</span>
                      {urgent ? (
                        <span className={styles.promoUrgentTag}>Ending Soon</span>
                      ) : isShortest ? (
                        <span className={styles.promoUrgentTag}>Shortest Window</span>
                      ) : (
                        <span className={styles.promoRankTag}>
                          Min {formatCurrency(offer.minOrderAmount)}
                        </span>
                      )}
                    </div>

                    <p className={styles.promoTitle} style={{ marginTop: '10px' }}>
                      {offer.title}
                    </p>
                    <p className={styles.promoDesc}>
                      {offer.description ||
                        `Min order ${formatCurrency(offer.minOrderAmount)}`}
                    </p>
                  </div>

                  <div className={styles.promoFooter}>
                    <span
                      className={`${styles.promoCountdown} ${
                        highlight ? styles.promoCountdownUrgent : ''
                      }`}
                    >
                      {formatPromoExpiry(offer.expiresAt, nowMs)}
                    </span>
                    <span className={styles.promoCopyHint}>
                      {copiedCode === offer.code ? 'Copied!' : 'Copy code'}
                    </span>
                  </div>
                </button>
              );
            })}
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
