import Link from 'next/link';
import { Flame } from 'lucide-react';
import styles from './Footer.module.css';

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <Flame size={15} color="var(--accent)" />
          <span>HungryBeast — Online Food Delivery Platform</span>
        </span>
        <div className={styles.links}>
          <Link href="/menu">Menu</Link>
          <Link href="/cart">Cart</Link>
          <Link href="/orders">Orders</Link>
          <Link href="/login">Account</Link>
        </div>
      </div>
    </footer>
  );
}
