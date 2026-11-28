import Link from 'next/link';
import styles from './Footer.module.css';

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <span>HungryBeast — Online Food Delivery System (Phase 1 Customer Module)</span>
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
