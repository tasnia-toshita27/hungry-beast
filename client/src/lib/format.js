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
    confirmed: 'Confirmed',
    preparing: 'Preparing',
    out_for_delivery: 'Out for Delivery',
    delivered: 'Delivered',
  };
  return map[status] || status;
}

export function formatPaymentMethod(method) {
  const map = {
    demo_card: 'Demo Card',
    demo_wallet: 'Demo Mobile Wallet',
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
