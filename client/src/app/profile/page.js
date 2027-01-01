'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bike, KeyRound, Save, Store, User } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import styles from './profile.module.css';

const VEHICLE_TYPES = ['Motorbike', 'E-Bike', 'Scooter', 'Bicycle'];

export default function ProfilePage() {
  const { user, loading: authLoading, isAuthenticated, updateProfile } = useAuth();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [defaultAddress, setDefaultAddress] = useState('');
  const [city, setCity] = useState('Dhaka');

  // Rider fields
  const [zone, setZone] = useState('');
  const [vehicleType, setVehicleType] = useState('Motorbike');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);

  // Restaurant owner primary kitchen
  const [primaryRestaurant, setPrimaryRestaurant] = useState(null);
  const [restName, setRestName] = useState('');
  const [restCuisine, setRestCuisine] = useState('');
  const [restAddress, setRestAddress] = useState('');

  // Password change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (authLoading || !isAuthenticated) return;
    let active = true;

    async function hydrateProfile() {
      try {
        const res = await api.get('/auth/me');
        if (!active) return;
        const u = res.user;
        setName(u.name || '');
        setPhone(u.phone || '');
        setDefaultAddress(u.defaultAddress || '');
        setCity(u.city || 'Dhaka');
        setZone(u.zone || '');
        setVehicleType(u.vehicleType || 'Motorbike');
        setVehicleNumber(u.vehicleNumber || '');
        setIsAvailable(u.isAvailable !== false);

        const firstRest = (res.restaurants || [])[0] || null;
        if (firstRest) {
          setPrimaryRestaurant(firstRest);
          setRestName(firstRest.name || '');
          setRestCuisine(firstRest.cuisine || '');
          setRestAddress(firstRest.address || '');
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load profile.');
      }
    }

    hydrateProfile();
    return () => {
      active = false;
    };
  }, [authLoading, isAuthenticated]);

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    setError('');
    setNotice('');

    try {
      const payload = { name, phone };

      if (user.role === 'customer' || user.role === 'admin') {
        payload.defaultAddress = defaultAddress;
        payload.city = city;
      } else if (user.role === 'rider') {
        payload.zone = zone;
        payload.vehicleType = vehicleType;
        payload.vehicleNumber = vehicleNumber;
        payload.isAvailable = isAvailable;
      } else if (user.role === 'restaurant_owner' && primaryRestaurant) {
        payload.restaurant = {
          _id: primaryRestaurant._id,
          name: restName,
          cuisine: restCuisine,
          address: restAddress,
        };
      }

      const res = await updateProfile(payload);
      if (res.restaurants?.[0]) {
        setPrimaryRestaurant(res.restaurants[0]);
      }
      setNotice('Profile information saved.');
    } catch (err) {
      setError(err.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setSavingPassword(true);
    setError('');
    setNotice('');

    try {
      await updateProfile({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setNotice('Password updated successfully.');
    } catch (err) {
      setError(err.message || 'Could not update password.');
    } finally {
      setSavingPassword(false);
    }
  }

  if (authLoading) {
    return <p className="page-subtitle">Loading profile...</p>;
  }

  if (!isAuthenticated) {
    return (
      <div className="empty-state">
        <h3>Sign in to view your profile</h3>
        <p>Log in to view and update your personal and role details.</p>
        <Link href="/login" className="btn btn-primary">
          Go to Login
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <span className="status-pill" style={{ marginBottom: '8px' }}>
          Role: {user.role.replace('_', ' ')}
        </span>
        <h1 className="page-title">Account Profile</h1>
        <p className="page-subtitle">
          Update your contact information, role-specific details, or password anytime.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className={styles.layout}>
        <form onSubmit={handleSaveProfile} className="card">
          <h2 className={styles.sectionTitle}>
            <User size={18} color="var(--accent)" />
            <span>Personal Information</span>
          </h2>

          <div className={styles.rowTwo}>
            <div className="field">
              <label htmlFor="prof-name">Full Name</label>
              <input
                id="prof-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input"
              />
            </div>

            <div className="field">
              <label htmlFor="prof-email">Email (read-only)</label>
              <input
                id="prof-email"
                type="email"
                value={user.email}
                disabled
                className="input"
                style={{ opacity: 0.7 }}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="prof-phone">Phone Number</label>
            <input
              id="prof-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+880 1711-000000"
              className="input"
            />
          </div>

          {(user.role === 'customer' || user.role === 'admin') && (
            <div className={styles.divider}>
              <h3 className={styles.sectionTitle} style={{ fontSize: '0.96rem' }}>
                Default Delivery Address
              </h3>
              <div className={styles.rowTwo}>
                <div className="field">
                  <label htmlFor="prof-addr">Street &amp; Apartment</label>
                  <input
                    id="prof-addr"
                    type="text"
                    value={defaultAddress}
                    onChange={(e) => setDefaultAddress(e.target.value)}
                    placeholder="House 14, Road 7, Dhanmondi"
                    className="input"
                  />
                </div>
                <div className="field">
                  <label htmlFor="prof-city">City</label>
                  <input
                    id="prof-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Dhaka"
                    className="input"
                  />
                </div>
              </div>
            </div>
          )}

          {user.role === 'rider' && (
            <div className={styles.divider}>
              <h3 className={styles.sectionTitle} style={{ fontSize: '0.96rem' }}>
                <Bike size={17} color="var(--accent)" />
                <span>Rider Profile</span>
              </h3>

              <div className={styles.toggleRow}>
                <div>
                  <strong style={{ fontSize: '0.9rem' }}>Available for Deliveries</strong>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Control whether you receive nearby delivery tasks
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={isAvailable}
                  onChange={(e) => setIsAvailable(e.target.checked)}
                  style={{ width: '18px', height: '18px', accentColor: 'var(--accent)' }}
                />
              </div>

              <div className={styles.rowTwo}>
                <div className="field">
                  <label htmlFor="prof-zone">Delivery Zone</label>
                  <input
                    id="prof-zone"
                    type="text"
                    value={zone}
                    onChange={(e) => setZone(e.target.value)}
                    placeholder="Banani & Gulshan"
                    className="input"
                  />
                </div>
                <div className="field">
                  <label htmlFor="prof-vehicle">Vehicle Type</label>
                  <select
                    id="prof-vehicle"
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
                <label htmlFor="prof-plate">Vehicle Plate / License Number</label>
                <input
                  id="prof-plate"
                  type="text"
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value)}
                  placeholder="Dhaka Metro LA-24-8821"
                  className="input"
                />
              </div>
            </div>
          )}

          {user.role === 'restaurant_owner' && primaryRestaurant && (
            <div className={styles.divider}>
              <h3 className={styles.sectionTitle} style={{ fontSize: '0.96rem' }}>
                <Store size={17} color="var(--accent)" />
                <span>Primary Kitchen Details</span>
              </h3>

              <div className={styles.rowTwo}>
                <div className="field">
                  <label htmlFor="prof-rname">Restaurant Name</label>
                  <input
                    id="prof-rname"
                    type="text"
                    required
                    value={restName}
                    onChange={(e) => setRestName(e.target.value)}
                    className="input"
                  />
                </div>
                <div className="field">
                  <label htmlFor="prof-rcuisine">Cuisine</label>
                  <input
                    id="prof-rcuisine"
                    type="text"
                    value={restCuisine}
                    onChange={(e) => setRestCuisine(e.target.value)}
                    className="input"
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="prof-raddr">Restaurant Address</label>
                <input
                  id="prof-raddr"
                  type="text"
                  required
                  value={restAddress}
                  onChange={(e) => setRestAddress(e.target.value)}
                  className="input"
                />
              </div>
            </div>
          )}

          <button type="submit" disabled={savingProfile} className="btn btn-primary">
            <Save size={15} />
            <span>{savingProfile ? 'Saving...' : 'Save Profile Changes'}</span>
          </button>
        </form>

        <form onSubmit={handleChangePassword} className="card">
          <h2 className={styles.sectionTitle}>
            <KeyRound size={18} color="var(--accent)" />
            <span>Security &amp; Password</span>
          </h2>

          <div className="field">
            <label htmlFor="cur-pass">Current Password</label>
            <input
              id="cur-pass"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              className="input"
            />
          </div>

          <div className="field">
            <label htmlFor="new-pass">New Password</label>
            <input
              id="new-pass"
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="input"
            />
          </div>

          <button type="submit" disabled={savingPassword} className="btn btn-secondary btn-full">
            {savingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
