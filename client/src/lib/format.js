export function formatCurrency(amount) {
  const numeric = Number(amount) || 0;
  return `৳${numeric.toLocaleString('en-US')}`;
}

export function formatDateTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatOrderStatus(status) {
  const map = {
    pending: 'Pending',
    confirmed: 'Accepted by Restaurant',
    preparing: 'Preparing',
    out_for_delivery: 'Handed Over · Out for Delivery',
    delivered: 'Delivered',
  };
  return map[status] || status;
}

export function formatPromoExpiry(expiresAt, nowMs = Date.now()) {
  if (!expiresAt) return '';
  const diffMs = new Date(expiresAt).getTime() - nowMs;
  if (diffMs <= 0) return 'Expired';
  const totalSeconds = Math.floor(diffMs / 1000);
  if (totalSeconds < 3600) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return mins > 0 ? `Ends in ${mins}m ${secs}s` : `Ends in ${secs}s`;
  }
  const totalHours = Math.floor(totalSeconds / 3600);
  if (totalHours < 24) {
    const mins = Math.floor((totalSeconds % 3600) / 60);
    return `Ends in ${totalHours}h ${mins}m`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  if (days < 7 && remHours > 0) {
    return `Ends in ${days}d ${remHours}h`;
  }
  return `Ends in ${days} day${days === 1 ? '' : 's'}`;
}

export function isPromoEndingSoon(expiresAt, nowMs = Date.now()) {
  if (!expiresAt) return false;
  const diffMs = new Date(expiresAt).getTime() - nowMs;
  return diffMs > 0 && diffMs <= 24 * 60 * 60 * 1000;
}

export function formatPaymentMethod(method) {
  const map = {
    bkash: 'bKash (SSLCommerz Sandbox)',
    nagad: 'Nagad (SSLCommerz Sandbox)',
    card: 'Card (SSLCommerz Sandbox)',
    sslcommerz: 'SSLCommerz Hosted Sandbox',
    demo_card: 'Card (Demo)',
    demo_wallet: 'Mobile Wallet (Demo)',
    cod: 'Cash on Delivery',
  };
  return map[method] || 'Not selected';
}

export function getRoleHomeRoute(role) {
  switch (role) {
    case 'admin':
      return '/admin';
    case 'restaurant_owner':
      return '/owner';
    case 'rider':
      return '/rider';
    case 'customer':
    default:
      return '/';
  }
}
