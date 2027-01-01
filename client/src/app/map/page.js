'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  Plus,
  Store,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useCart } from '@/context/CartContext';
import { useRealtimeEvents } from '@/lib/useRealtimeEvents';
import { buildGoogleMapsDirectionsUrl, calculateDistanceKm } from '@/lib/geo';
import { formatCurrency } from '@/lib/format';
import LeafletMap from '@/components/LeafletMap';
import styles from './map.module.css';

export default function RestaurantMapPage() {
  const { addItem } = useCart();
  const [restaurants, setRestaurants] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [userLocation, setUserLocation] = useState(null);
  const [showPermissionAsk, setShowPermissionAsk] = useState(false);
  const [locating, setLocating] = useState(false);
  const [addedId, setAddedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadRestaurants() {
    setError('');
    try {
      const res = await api.get('/foods/restaurants');
      const list = res.restaurants || [];
      setRestaurants(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0]._id);
      }
    } catch (err) {
      setError(err.message || 'Unable to load restaurant locations.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRestaurants();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useRealtimeEvents({
    onStockUpdate: () => {
      loadRestaurants();
    },
  });

  function requestBrowserLocation() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setShowPermissionAsk(false);
        setLocating(false);
      },
      (geoErr) => {
        setError(
          geoErr.code === 1
            ? 'Location permission was denied. You can still browse all kitchens on the map.'
            : 'Unable to determine your location right now.'
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function handleQuickAdd(food) {
    addItem(food, 1);
    setAddedId(food._id);
    setTimeout(() => setAddedId(''), 1100);
  }

  const enriched = restaurants
    .map((r) => ({
      ...r,
      distanceKm: userLocation
        ? calculateDistanceKm(userLocation.lat, userLocation.lng, r.lat, r.lng)
        : null,
    }))
    .sort((a, b) => {
      if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
      return 0;
    });

  const selectedRestaurant =
    enriched.find((r) => r._id === selectedId) || enriched[0] || null;

  const markers = enriched.map((r, idx) => ({
    id: r._id,
    lat: r.lat,
    lng: r.lng,
    badge: String(idx + 1),
    popup: `${r.name} (${r.availableDishes} available dishes)`,
    color: r.isOpen ? undefined : '#646368',
  }));

  const routePoints =
    userLocation &&
    selectedRestaurant &&
    selectedRestaurant.lat != null &&
    selectedRestaurant.lng != null
      ? [
          [userLocation.lat, userLocation.lng],
          [selectedRestaurant.lat, selectedRestaurant.lng],
        ]
      : null;

  return (
    <div>
      <div className={styles.headerRow}>
        <div>
          <h1 className="page-title">Explore Kitchens on Map</h1>
          <p className="page-subtitle">
            Click any restaurant pin on the OpenStreetMap view to inspect its location and order
            available dishes directly.
          </p>
        </div>

        <button
          type="button"
          onClick={() => (userLocation ? requestBrowserLocation() : setShowPermissionAsk(true))}
          disabled={locating}
          className="btn btn-primary btn-sm"
        >
          <LocateFixed size={15} />
          <span>{locating ? 'Locating...' : userLocation ? 'Update My Location' : 'Use My Location'}</span>
        </button>
      </div>

      {showPermissionAsk && !userLocation && (
        <div className={styles.permissionBanner}>
          <div>
            <strong>Location Permission Request:</strong> Allow HungryBeast to read your GPS
            coordinates so we can pin your location, calculate distances to each kitchen, and sort
            the nearest restaurants first.
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={requestBrowserLocation}
              disabled={locating}
              className="btn btn-primary btn-sm"
            >
              Allow Location
            </button>
            <button
              type="button"
              onClick={() => setShowPermissionAsk(false)}
              className="btn btn-secondary btn-sm"
            >
              Not Now
            </button>
          </div>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <p className="page-subtitle">Loading interactive restaurant map...</p>
      ) : (
        <div className={styles.layout}>
          <div>
            <LeafletMap
              height={420}
              markers={markers}
              selectedMarkerId={selectedRestaurant?._id}
              onMarkerClick={(m) => setSelectedId(m.id)}
              userLocation={userLocation}
              routePoints={routePoints}
            />

            <div className={styles.restList}>
              {enriched.map((rest, idx) => (
                <button
                  key={rest._id}
                  type="button"
                  onClick={() => setSelectedId(rest._id)}
                  className={`${styles.restCard} ${
                    selectedRestaurant?._id === rest._id ? styles.restCardActive : ''
                  }`}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '0.94rem' }}>
                        {idx + 1}. {rest.name}
                      </strong>
                      <span
                        className={`status-pill ${rest.isOpen ? 'status-paid' : 'status-failed'}`}
                      >
                        {rest.isOpen ? 'Open' : 'Closed'}
                      </span>
                      {rest.distanceKm !== null && (
                        <span className="status-pill">{rest.distanceKm} km away</span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                      {rest.cuisine} · {rest.address}
                    </div>
                  </div>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--accent)' }}>
                    {rest.availableDishes} available
                  </span>
                </button>
              ))}
            </div>
          </div>

          <aside className={styles.panelCard}>
            {selectedRestaurant ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                  <div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: 'var(--accent)', fontWeight: 600 }}>
                      <Store size={14} /> {selectedRestaurant.cuisine}
                    </div>
                    <h2 style={{ margin: '4px 0 6px', fontSize: '1.25rem', fontWeight: 600 }}>
                      {selectedRestaurant.name}
                    </h2>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                      <MapPin size={14} /> {selectedRestaurant.address}
                    </div>
                  </div>
                  <span
                    className={`status-pill ${selectedRestaurant.isOpen ? 'status-paid' : 'status-failed'}`}
                  >
                    {selectedRestaurant.isOpen ? 'Open' : 'Closed'}
                  </span>
                </div>

                <div style={{ marginTop: '14px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <a
                    href={buildGoogleMapsDirectionsUrl(userLocation, selectedRestaurant)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    <Navigation size={14} />
                    <span>Navigate</span>
                    <ExternalLink size={12} />
                  </a>
                  <Link
                    href={`/menu?search=${encodeURIComponent(selectedRestaurant.name)}`}
                    className="btn btn-secondary btn-sm"
                  >
                    Filter in Full Menu
                  </Link>
                </div>

                <div className={styles.foodList}>
                  <strong style={{ fontSize: '0.9rem' }}>
                    Available Foods ({selectedRestaurant.availableDishes}/{selectedRestaurant.totalDishes})
                  </strong>

                  {(selectedRestaurant.foods || []).map((food) => {
                    const out = !selectedRestaurant.isOpen || !food.isAvailable || food.stock <= 0;
                    return (
                      <div key={food._id} className={styles.foodRow}>
                        <img src={food.image} alt={food.name} className={styles.foodThumb} />
                        <div className={styles.foodInfo}>
                          <Link href={`/foods/${food._id}`} className={styles.foodName}>
                            {food.name}
                          </Link>
                          <div className={styles.foodMeta}>
                            {formatCurrency(food.price)} ·{' '}
                            {out ? 'Stock Out' : `${food.stock} in stock`}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={out}
                          onClick={() => handleQuickAdd(food)}
                          className={`btn btn-sm ${
                            out
                              ? 'btn-secondary'
                              : addedId === food._id
                                ? 'btn-secondary'
                                : 'btn-primary'
                          }`}
                        >
                          {out ? (
                            'Unavailable'
                          ) : addedId === food._id ? (
                            <>
                              <Check size={13} /> Added
                            </>
                          ) : (
                            <>
                              <Plus size={13} /> Add
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="page-subtitle">Select a restaurant on the map to see its menu.</p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
