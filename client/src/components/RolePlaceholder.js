'use client';

import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';

export default function RolePlaceholder({ expectedRole, title, description, plannedFeatures }) {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return <p className="page-subtitle">Checking session...</p>;
  }

  if (!isAuthenticated) {
    return (
      <div className="empty-state">
        <h3>Sign in required</h3>
        <p>Please log in with a {expectedRole.replace('_', ' ')} account to view this page.</p>
        <Link href="/login" className="btn btn-primary">
          Go to Login
        </Link>
      </div>
    );
  }

  if (user.role !== expectedRole) {
    return (
      <div className="empty-state">
        <h3>Access restricted</h3>
        <p>
          You are signed in as <strong>{user.role.replace('_', ' ')}</strong>. This portal is
          reserved for <strong>{expectedRole.replace('_', ' ')}</strong> accounts.
        </p>
        <Link href="/" className="btn btn-secondary">
          Return Home
        </Link>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '680px' }}>
      <div className="page-header">
        <span className="status-pill" style={{ marginBottom: '12px' }}>
          Phase 2 Placeholder
        </span>
        <h1 className="page-title">{title}</h1>
        <p className="page-subtitle">{description}</p>
      </div>

      <div className="card">
        <p style={{ marginTop: 0 }}>
          Signed in as <strong>{user.name}</strong> ({user.email}).
        </p>
        <p style={{ color: 'var(--text-muted)', marginBottom: '12px' }}>
          Planned capabilities for Phase 2:
        </p>
        <ul style={{ margin: '0 0 24px', paddingLeft: '20px', color: 'var(--text-muted)' }}>
          {plannedFeatures.map((feat) => (
            <li key={feat} style={{ marginBottom: '6px' }}>
              {feat}
            </li>
          ))}
        </ul>
        <Link href="/" className="btn btn-secondary">
          Browse Customer Storefront
        </Link>
      </div>
    </div>
  );
}
