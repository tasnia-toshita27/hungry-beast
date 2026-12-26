'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { getRoleHomeRoute } from '@/lib/format';

const DEMO_ACCOUNTS = [
  { role: 'Customer', email: 'customer@demo.com', password: 'password123', dest: '/' },
  { role: 'Restaurant Owner', email: 'owner@demo.com', password: 'password123', dest: '/owner' },
  { role: 'Rider', email: 'rider@demo.com', password: 'password123', dest: '/rider' },
  { role: 'Admin', email: 'admin@demo.com', password: 'password123', dest: '/admin' },
];

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      router.push(getRoleHomeRoute(user.role));
    } catch (err) {
      setError(err.message || 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(account) {
    setEmail(account.email);
    setPassword(account.password);
    setError('');
  }

  return (
    <div className="auth-container">
      <div className="page-header">
        <h1 className="page-title">Log in</h1>
        <p className="page-subtitle">Sign in with your email and password to continue.</p>
      </div>

      <form onSubmit={handleSubmit} className="card">
        {error && <div className="alert alert-error">{error}</div>}

        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="customer@demo.com"
            className="input"
          />
        </div>

        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="input"
          />
        </div>

        <button type="submit" disabled={submitting} className="btn btn-primary btn-full">
          {submitting ? 'Signing in...' : 'Log in'}
        </button>

        <p className="auth-footer">
          New customer?{' '}
          <Link href="/register" className="text-link">
            Create an account
          </Link>
        </p>
      </form>

      <div className="demo-box">
        <h3>Demo Accounts</h3>
        <div className="demo-list">
          {DEMO_ACCOUNTS.map((account) => (
            <div key={account.email} className="demo-row">
              <div>
                <strong>{account.role}</strong>
                <div>
                  <code>{account.email}</code> / <code>{account.password}</code>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fillDemo(account)}
              >
                Use
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
