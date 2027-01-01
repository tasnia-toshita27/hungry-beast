'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Beef,
  CakeSlice,
  Check,
  Clock,
  Coffee,
  Copy,
  Flame,
  LayoutGrid,
  Pizza,
  Search,
  ShieldCheck,
  Soup,
  Sparkles,
  Star,
  Tag,
} from 'lucide-react';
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

const CATEGORY_ITEMS = [
  { name: 'All', icon: LayoutGrid },
  { name: 'Burgers', icon: Beef },
  { name: 'Pizza', icon: Pizza },
  { name: 'Rice & Bowls', icon: Soup },
  { name: 'Desserts', icon: CakeSlice },
  { name: 'Drinks', icon: Coffee },
];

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

  const activeRankedOffers = [...offers]
    .filter((o) => new Date(o.expiresAt).getTime() > nowMs)
    .sort((a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime());

  const heroPrimary = foods[0] || {
    _id: '65f1c0000000000000000001',
    name: 'Classic Smash Cheeseburger',
    restaurantName: 'Hearth & Bun',
    price: 360,
    ratingAvg: 4.5,
    image:
      'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=80',
  };

  return (
    <div>
      <section className={styles.hero}>
        <div>
          <div className={styles.eyebrow}>
            <span className={styles.liveDot} aria-hidden="true" />
            <span>Fresh Local Kitchens · Real-Time Delivery Tracking</span>
          </div>

          <h1 className={styles.heroTitle}>
            Crafted meals, <span className={styles.heroAccent}>delivered fresh</span> to your door.
          </h1>
          <p className={styles.heroSubtitle}>
            Explore burgers, sourdough pizzas, rice bowls, desserts, and specialty drinks with live
            stock counts, SSLCommerz Sandbox checkout, and an AI taste concierge.
          </p>

          <form onSubmit={handleSearchSubmit} className={styles.searchForm}>
            <Search size={18} className={styles.searchIcon} />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search smash burgers, sourdough pizza, or kitchens..."
              className={styles.searchInput}
              aria-label="Search food"
            />
            <button type="submit" className="btn btn-primary btn-sm">
              Search
            </button>
          </form>

          <div className={styles.chips} role="tablist" aria-label="Food categories">
            {CATEGORY_ITEMS.map(({ name, icon: Icon }) => (
              <button
                key={name}
                type="button"
                onClick={() => setActiveCategory(name)}
                className={`${styles.chip} ${activeCategory === name ? styles.chipActive : ''}`}
              >
                <Icon size={14} />
                <span>{name}</span>
              </button>
            ))}
          </div>

          <div className={styles.trustRow}>
            <span className={styles.trustItem}>
              <Clock size={14} /> 15–25 min prep
            </span>
            <span className={styles.trustItem}>
              <ShieldCheck size={14} /> SSLCommerz Sandbox
            </span>
            <span className={styles.trustItem}>
              <Sparkles size={14} /> AI Taste Matcher
            </span>
          </div>
        </div>

        <div className={styles.heroVisual} aria-hidden="true">
          <div className={styles.heroHalo} />

          <div className={styles.floatingPill}>
            <Flame size={13} /> Live Kitchen Stock
          </div>

          <Link href={`/foods/${heroPrimary._id}`} className={styles.mainDishCard}>
            <img
              src={heroPrimary.image}
              alt={heroPrimary.name}
              className={styles.mainDishImg}
            />
            <div className={styles.mainDishInfo}>
              <div className={styles.mainDishName}>{heroPrimary.name}</div>
              <div className={styles.mainDishMeta}>
                <span>{heroPrimary.restaurantName}</span>
                <strong style={{ color: 'var(--text)' }}>
                  {formatCurrency(heroPrimary.price)}
                </strong>
              </div>
            </div>
          </Link>

          <div className={styles.orbitCardTop}>
            <img
              src="https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=300&q=80"
              alt="Margherita Pizza"
              className={styles.orbitThumb}
            />
            <div>
              <div className={styles.orbitTitle}>Margherita 12&quot;</div>
              <div className={styles.orbitSub}>
                <Star size={11} fill="var(--accent)" color="var(--accent)" /> 5.0 · Forno Bianco
              </div>
            </div>
          </div>

          <div className={styles.orbitCardBottom}>
            <img
              src="https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=300&q=80"
              alt="Teriyaki Chicken Bowl"
              className={styles.orbitThumb}
            />
            <div>
              <div className={styles.orbitTitle}>Teriyaki Bowl</div>
              <div className={styles.orbitSub}>
                <Clock size={11} /> 15 min · Saffron Bowl Co.
              </div>
            </div>
          </div>
        </div>
      </section>

      {activeRankedOffers.length > 0 && (
        <section className={styles.promoSection} aria-label="Active promo offers">
          <div className={styles.promoHeader}>
            <h2>
              <Tag size={17} color="var(--accent)" />
              Active Promo Codes
            </h2>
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
                        <span className={styles.promoUrgentTag}>
                          <Flame size={11} /> Ending Soon
                        </span>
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
                      {offer.description || `Min order ${formatCurrency(offer.minOrderAmount)}`}
                    </p>
                  </div>

                  <div className={styles.promoFooter}>
                    <span
                      className={`${styles.promoCountdown} ${
                        highlight ? styles.promoCountdownUrgent : ''
                      }`}
                    >
                      <Clock size={12} />
                      {formatPromoExpiry(offer.expiresAt, nowMs)}
                    </span>
                    <span className={styles.promoCopyHint}>
                      {copiedCode === offer.code ? (
                        <>
                          <Check size={12} /> Copied
                        </>
                      ) : (
                        <>
                          <Copy size={12} /> Copy
                        </>
                      )}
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
            <span>View full menu</span>
            <ArrowRight size={15} />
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
