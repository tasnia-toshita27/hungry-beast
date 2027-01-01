'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bike, Store, User } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getRoleHomeRoute } from '@/lib/format';
import styles from './register.module.css';

const ROLE_OPTIONS = [
  {
    id: 'customer',
    label: 'Customer',
    desc: 'Order food, track live delivery & rate dishes',
    icon: User,
  },
  {
    id: 'rider',
    label: 'Rider',
    desc: 'Accept nearby delivery tasks & earn fees',
    icon: Bike,
  },
  {
    id: 'restaurant_owner',
    label: 'Restaurant Owner',
    desc: 'List your kitchen, manage menu & orders',
    icon: Store,
  },
];

const VEHICLE_TYPES = ['Motorbike', 'E-Bike', 'Scooter', 'Bicycle'];

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();

  const [role, setRole] = useState('customer');

  // Common fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');

  // Customer fields
  const [defaultAddress, setDefaultAddress] = useState('');
  const [city, setCity] = useState('Dhaka');

  // Rider fields
  const [zone, setZone] = useState('');
  const [vehicleType, setVehicleType] = useState('Motorbike');
  const [vehicleNumber, setVehicleNumber] = useState('');

  // Restaurant owner fields
  const [restaurantName, setRestaurantName] = useState('');
  const [cuisine, setCuisine] = useState('');
  const [restaurantAddress, setRestaurantAddress] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const payload = {
        role,
        name,
        email,
        password,
        phone,
      };

      if (role === 'customer') {
        payload.defaultAddress = defaultAddress;
        payload.city = city;
      } else if (role === 'rider') {
        payload.zone = zone;
        payload.vehicleType = vehicleType;
        payload.vehicleNumber = vehicleNumber;
      } else if (role === 'restaurant_owner') {
        payload.restaurantName = restaurantName;
        payload.cuisine = cuisine;
        payload.restaurantAddress = restaurantAddress;
      }

      const createdUser = await register(payload);
      router.push(getRoleHomeRoute(createdUser.role));
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.wrap}>
      <div className="page-header">
        <h1 className="page-title">Create account</h1>
        <p className="page-subtitle">
          Choose your role to get started. You can update your profile information anytime later.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="card">
        {error && <div className="alert alert-error">{error}</div>}

        <div className="field" style={{ marginBottom: '8px' }}>
          <label>Registering as</label>
        </div>
        <div className={styles.roleGrid} role="radiogroup" aria-label="Account role">
          {ROLE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = role === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  setRole(opt.id);
                  setError('');
                }}
                className={`${styles.roleCard} ${active ? styles.roleCardActive : ''}`}
              >
                <Icon size={18} color={active ? 'var(--accent)' : 'var(--text-muted)'} />
                <span className={styles.roleTitle}>{opt.label}</span>
                <span className={styles.roleDesc}>{opt.desc}</span>
              </button>
            );
          })}
        </div>

        <div className={styles.rowTwo}>
          <div className="field">
            <label htmlFor="name">Full name *</label>
            <input
              id="name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Amina Rahman"
              className="input"
            />
          </div>

          <div className="field">
            <label htmlFor="email">Email *</label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="input"
            />
          </div>
        </div>

        <div className={styles.rowTwo}>
          <div className="field">
            <label htmlFor="password">Password *</label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="input"
            />
          </div>

          <div className="field">
            <label htmlFor="phone">
              Phone {role === 'customer' ? '(optional)' : '*'}
            </label>
            <input
              id="phone"
              type="tel"
              required={role !== 'customer'}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+880 1711-000000"
              className="input"
            />
          </div>
        </div>

        {role === 'customer' && (
          <>
            <div className={styles.sectionDivider}>Customer Delivery Preferences</div>
            <div className={styles.rowTwo}>
              <div className="field">
                <label htmlFor="cust-address">Default Street Address (optional)</label>
                <input
                  id="cust-address"
                  type="text"
                  value={defaultAddress}
                  onChange={(e) => setDefaultAddress(e.target.value)}
                  placeholder="House 14, Road 7, Dhanmondi"
                  className="input"
                />
              </div>
              <div className="field">
                <label htmlFor="cust-city">City</label>
                <input
                  id="cust-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Dhaka"
                  className="input"
                />
              </div>
            </div>
          </>
        )}

        {role === 'rider' && (
          <>
            <div className={styles.sectionDivider}>Rider Details</div>
            <div className={styles.rowTwo}>
              <div className="field">
                <label htmlFor="rider-zone">Delivery Zone / Area *</label>
                <input
                  id="rider-zone"
                  type="text"
                  required
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  placeholder="e.g. Banani & Gulshan"
                  className="input"
                />
              </div>

              <div className="field">
                <label htmlFor="rider-vehicle">Vehicle Type *</label>
                <select
                  id="rider-vehicle"
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value)}
                  className="select"
                >
                  {VEHICLE_TYPES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="rider-plate">Vehicle Plate / License Number (optional)</label>
              <input
                id="rider-plate"
                type="text"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value)}
                placeholder="e.g. Dhaka Metro LA-24-8821"
                className="input"
              />
            </div>
          </>
        )}

        {role === 'restaurant_owner' && (
          <>
            <div className={styles.sectionDivider}>Restaurant / Kitchen Details</div>
            <div className={styles.rowTwo}>
              <div className="field">
                <label htmlFor="owner-rest-name">Restaurant Name *</label>
                <input
                  id="owner-rest-name"
                  type="text"
                  required
                  value={restaurantName}
                  onChange={(e) => setRestaurantName(e.target.value)}
                  placeholder="e.g. Spice & Flame Kitchen"
                  className="input"
                />
              </div>

              <div className="field">
                <label htmlFor="owner-cuisine">Cuisine Type *</label>
                <input
                  id="owner-cuisine"
                  type="text"
                  required
                  value={cuisine}
                  onChange={(e) => setCuisine(e.target.value)}
                  placeholder="e.g. Burgers & Grill"
                  className="input"
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="owner-rest-address">Restaurant Address *</label>
              <input
                id="owner-rest-address"
                type="text"
                required
                value={restaurantAddress}
                onChange={(e) => setRestaurantAddress(e.target.value)}
                placeholder="House 14, Road 11, Banani, Dhaka"
                className="input"
              />
            </div>
          </>
        )}

        <button type="submit" disabled={submitting} className="btn btn-primary btn-full">
          {submitting
            ? 'Creating account...'
            : `Create ${ROLE_OPTIONS.find((r) => r.id === role)?.label} Account`}
        </button>

        <p className="auth-footer">
          Already have an account?{' '}
          <Link href="/login" className="text-link">
            Log in
          </Link>
        </p>
      </form>
    </div>
  );
}
