'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { getRoleHomeRoute } from '@/lib/format';
import styles from './Navbar.module.css';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const { itemCount } = useCart();

  function handleLogout() {
    logout();
    router.push('/');
  }

  const isCustomer = !user || user.role === 'customer';

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand}>
          <span className={styles.brandDot} aria-hidden="true" />
          HungryBeast
        </Link>

        <nav className={styles.nav} aria-label="Main navigation">
          <Link href="/" className={`${styles.link} ${pathname === '/' ? styles.active : ''}`}>
            Home
          </Link>
          <Link
            href="/menu"
            className={`${styles.link} ${pathname.startsWith('/menu') || pathname.startsWith('/foods') ? styles.active : ''}`}
          >
            Menu
          </Link>
          {isAuthenticated && isCustomer && (
            <Link
              href="/orders"
              className={`${styles.link} ${pathname.startsWith('/orders') ? styles.active : ''}`}
            >
              Orders
            </Link>
          )}
          {isAuthenticated && !isCustomer && (
            <Link
              href={getRoleHomeRoute(user.role)}
              className={`${styles.link} ${pathname === getRoleHomeRoute(user.role) ? styles.active : ''}`}
            >
              Dashboard
            </Link>
          )}
        </nav>

        <div className={styles.actions}>
          {isCustomer && (
            <Link href="/cart" className={styles.cartLink}>
              Cart
              {itemCount > 0 && <span className={styles.cartCount}>{itemCount}</span>}
            </Link>
          )}

          {isAuthenticated ? (
            <>
              <span className={styles.userChip} title={user.email}>
                {user.name}
              </span>
              <button type="button" onClick={handleLogout} className="btn btn-secondary btn-sm">
                Log out
              </button>
            </>
          ) : (
            <Link href="/login" className="btn btn-primary btn-sm">
              Log in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
