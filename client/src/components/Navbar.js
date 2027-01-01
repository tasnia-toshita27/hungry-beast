'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ClipboardList,
  Flame,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  ShoppingBag,
  User,
  UtensilsCrossed,
} from 'lucide-react';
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
          <span className={styles.brandMark} aria-hidden="true">
            <Flame size={16} />
          </span>
          HungryBeast
        </Link>

        <nav className={styles.nav} aria-label="Main navigation">
          <Link href="/" className={`${styles.link} ${pathname === '/' ? styles.active : ''}`}>
            <Home size={15} />
            <span>Home</span>
          </Link>
          <Link
            href="/menu"
            className={`${styles.link} ${pathname.startsWith('/menu') || pathname.startsWith('/foods') ? styles.active : ''}`}
          >
            <UtensilsCrossed size={15} />
            <span>Menu</span>
          </Link>
          <Link
            href="/map"
            className={`${styles.link} ${pathname.startsWith('/map') ? styles.active : ''}`}
          >
            <MapPin size={15} />
            <span>Map</span>
          </Link>
          {isAuthenticated && isCustomer && (
            <Link
              href="/orders"
              className={`${styles.link} ${pathname.startsWith('/orders') ? styles.active : ''}`}
            >
              <ClipboardList size={15} />
              <span>Orders</span>
            </Link>
          )}
          {isAuthenticated && !isCustomer && (
            <Link
              href={getRoleHomeRoute(user.role)}
              className={`${styles.link} ${pathname === getRoleHomeRoute(user.role) ? styles.active : ''}`}
            >
              <LayoutDashboard size={15} />
              <span>Dashboard</span>
            </Link>
          )}
        </nav>

        <div className={styles.actions}>
          {isCustomer && (
            <Link href="/cart" className={styles.cartLink}>
              <ShoppingBag size={15} />
              <span>Cart</span>
              {itemCount > 0 && <span className={styles.cartCount}>{itemCount}</span>}
            </Link>
          )}

          {isAuthenticated ? (
            <>
              <Link
                href="/profile"
                className={`${styles.link} ${pathname === '/profile' ? styles.active : ''}`}
                title={`Manage profile (${user.email})`}
              >
                <User size={15} />
                <span className={styles.userChip}>{user.name}</span>
              </Link>
              <button type="button" onClick={handleLogout} className="btn btn-secondary btn-sm">
                <LogOut size={14} />
                <span>Log out</span>
              </button>
            </>
          ) : (
            <Link href="/login" className="btn btn-primary btn-sm">
              <LogIn size={14} />
              <span>Log in</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
