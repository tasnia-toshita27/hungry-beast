'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useRealtimeEvents } from '@/lib/useRealtimeEvents';
import FoodCard from '@/components/FoodCard';
import styles from './menu.module.css';

function MenuContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'All');
  const [sort, setSort] = useState(searchParams.get('sort') || '');

  const [foods, setFoods] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function fetchFoods() {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        if (category && category !== 'All') params.set('category', category);
        if (sort) params.set('sort', sort);

        const qs = params.toString();
        const res = await api.get(`/foods${qs ? `?${qs}` : ''}`);
        if (active) {
          setFoods(res.foods || []);
          setCategories(res.categories || []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Failed to load menu.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    const timer = setTimeout(fetchFoods, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, category, sort]);

  useRealtimeEvents({
    onStockUpdate: ({ updates = [] }) => {
      const map = new Map(updates.map((u) => [u._id, u]));
      setFoods((prev) =>
        prev.map((food) => (map.has(food._id) ? { ...food, ...map.get(food._id) } : food))
      );
    },
    onFoodCreated: ({ food }) => {
      if (!food) return;
      if (category !== 'All' && food.category !== category) return;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matches =
          food.name.toLowerCase().includes(q) ||
          food.restaurantName.toLowerCase().includes(q) ||
          food.category.toLowerCase().includes(q);
        if (!matches) return;
      }
      setFoods((prev) => (prev.some((f) => f._id === food._id) ? prev : [food, ...prev]));
    },
    onFoodDeleted: ({ foodId }) => {
      setFoods((prev) => prev.filter((f) => f._id !== foodId));
    },
  });

  function updateQuery(nextSearch, nextCategory, nextSort) {
    const params = new URLSearchParams();
    if (nextSearch.trim()) params.set('search', nextSearch.trim());
    if (nextCategory && nextCategory !== 'All') params.set('category', nextCategory);
    if (nextSort) params.set('sort', nextSort);
    const qs = params.toString();
    router.replace(`/menu${qs ? `?${qs}` : ''}`, { scroll: false });
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Food Menu</h1>
        <p className="page-subtitle">
          Explore all dishes across our partner kitchens. Filter by category or sort by price and
          customer rating.
        </p>
      </div>

      <div className={styles.controls}>
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            updateQuery(e.target.value, category, sort);
          }}
          placeholder="Search dishes or restaurants..."
          className="input"
          aria-label="Search menu"
        />

        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            updateQuery(search, e.target.value, sort);
          }}
          className="select"
          aria-label="Filter by category"
        >
          <option value="All">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            updateQuery(search, category, e.target.value);
          }}
          className="select"
          aria-label="Sort dishes"
        >
          <option value="">Featured First</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="rating">Highest Rated</option>
        </select>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <p className="page-subtitle">Loading catalog...</p>
      ) : foods.length === 0 ? (
        <div className="empty-state">
          <h3>No matching dishes</h3>
          <p>Try clearing your search or switching to another category.</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setSearch('');
              setCategory('All');
              setSort('');
              router.replace('/menu');
            }}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <p className={styles.resultMeta}>
            Showing {foods.length} {foods.length === 1 ? 'dish' : 'dishes'}
          </p>
          <div className="food-grid">
            {foods.map((food) => (
              <FoodCard key={food._id} food={food} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default function MenuPage() {
  return (
    <Suspense fallback={<p className="page-subtitle">Loading menu...</p>}>
      <MenuContent />
    </Suspense>
  );
}
