const env = require('../config/env');
const foodRepository = require('../repositories/foodRepository');
const orderRepository = require('../repositories/orderRepository');
const userRepository = require('../repositories/userRepository');
const offerRepository = require('../repositories/offerRepository');
const paymentRepository = require('../repositories/paymentRepository');
const reviewRepository = require('../repositories/reviewRepository');
const reportRepository = require('../repositories/reportRepository');

const TASTE_SYNONYMS = {
  juicy: ['beef', 'patty', 'smash', 'grilled', 'burger', 'braised', 'chargrilled'],
  crispy: ['crispy', 'crunchy', 'buttermilk', 'crisp'],
  spicy: ['chili', 'hot', 'gochujang', 'spiced', 'pepper', 'smoked'],
  cheesy: ['cheddar', 'swiss', 'mozzarella', 'parmesan', 'cheeseburger', 'cheese', 'halloumi'],
  sweet: ['honey', 'cheesecake', 'tiramisu', 'chocolate', 'vanilla', 'dessert', 'desserts', 'cane'],
  healthy: ['chickpea', 'bowl', 'salad', 'spinach', 'cucumber', 'rice', 'halloumi', 'mint'],
  veg: ['margherita', 'mushroom', 'chickpea', 'halloumi', 'cheesecake', 'tiramisu', 'matcha', 'mint'],
  vegetarian: ['margherita', 'mushroom', 'chickpea', 'halloumi', 'cheesecake', 'tiramisu'],
  cold: ['iced', 'cold', 'chilled', 'cooler', 'sparkling', 'drinks', 'drink'],
  coffee: ['espresso', 'cold brew', 'tiramisu', 'tonic'],
  refreshing: ['mint', 'lime', 'cooler', 'matcha', 'yuzu', 'tonic', 'drinks'],
  burger: ['burger', 'burgers', 'cheeseburger', 'brioche', 'patty'],
  pizza: ['pizza', 'margherita', 'pepperoni', 'sourdough'],
  rice: ['rice', 'bowl', 'bowls', 'bibimbap', 'teriyaki', 'pilaf'],
  dessert: ['dessert', 'desserts', 'cheesecake', 'tiramisu', 'chocolate'],
  drink: ['drink', 'drinks', 'latte', 'brew', 'cooler', 'matcha', 'mint', 'lime'],
};

const KNOWN_AREAS = ['banani', 'gulshan', 'dhanmondi', 'uttara', 'dhaka'];

function parsePriceBounds(text) {
  const lower = text.toLowerCase();
  let minPrice = null;
  let maxPrice = null;

  const betweenMatch = lower.match(/(?:between|from)\s*৳?\s*(\d{2,4})\s*(?:and|to|-)\s*৳?\s*(\d{2,4})/);
  if (betweenMatch) {
    minPrice = Number(betweenMatch[1]);
    maxPrice = Number(betweenMatch[2]);
    return { minPrice, maxPrice };
  }

  const rangeMatch = lower.match(/৳?\s*(\d{2,4})\s*-\s*৳?\s*(\d{2,4})/);
  if (rangeMatch) {
    minPrice = Number(rangeMatch[1]);
    maxPrice = Number(rangeMatch[2]);
    return { minPrice, maxPrice };
  }

  const underMatch = lower.match(/(?:under|below|less than|max|within|upto|up to|budget(?: of)?)\s*৳?\s*(\d{2,4})/);
  if (underMatch) {
    maxPrice = Number(underMatch[1]);
  }

  const overMatch = lower.match(/(?:over|above|more than|min|at least)\s*৳?\s*(\d{2,4})/);
  if (overMatch) {
    minPrice = Number(overMatch[1]);
  }

  if (maxPrice === null && /\b(cheap|budget|affordable|low price)\b/.test(lower)) {
    maxPrice = 350;
  }

  return { minPrice, maxPrice };
}

function detectAreas(text) {
  const lower = text.toLowerCase();
  return KNOWN_AREAS.filter((area) => lower.includes(area));
}

function checkPrivacyAndRoleGuard(role, message) {
  const lower = message.toLowerCase();

  if (/\b(password|passwordhash|secret|jwt|cvv|pin number|card number)\b/.test(lower)) {
    return 'For security and privacy protection, I cannot access or disclose passwords, PINs, card numbers, or authentication secrets.';
  }

  if (role === 'customer') {
    if (
      /\b(total revenue|platform revenue|admin report|all users|user list|customer list|other customer|rider earnings|restaurant sales|system issues|worst rider)\b/.test(
        lower
      )
    ) {
      return 'Privacy & Role Limit: As a Customer, your AI assistant only accesses the public food menu, restaurant locations, and active promo codes. Sales analytics, user lists, and operational reports are restricted to Restaurant Owners and Admins.';
    }
  }

  if (role === 'rider') {
    if (
      /\b(total revenue|platform revenue|admin report|all users|user list|customer email|best selling food|sales summary|promo create)\b/.test(
        lower
      )
    ) {
      return 'Privacy & Role Limit: As a Rider, your AI assistant is scoped strictly to nearby available delivery tasks, your own assigned/completed deliveries, earnings, and rider ratings.';
    }
  }

  if (role === 'restaurant_owner') {
    if (
      /\b(all users|user list|other restaurant|platform-wide|platform revenue|all riders earnings|customer password)\b/.test(
        lower
      )
    ) {
      return 'Privacy & Role Limit: As a Restaurant Owner, your AI assistant is strictly limited to your own kitchens, menu stock, sales performance, and reviews — platform-wide analytics are restricted to Admins.';
    }
  }

  return null;
}

function getSuggestionsForRole(role) {
  switch (role) {
    case 'admin':
      return [
        'Give me a full executive summary of the platform',
        'Which foods are selling best and which are not selling?',
        'Which riders and restaurants are performing well or need attention?',
        'What operational issues should I fix right now?',
      ];
    case 'restaurant_owner':
      return [
        'Summarize my restaurant sales and revenue',
        'Which of my dishes are selling best and worst?',
        'How can I attract more customers and boost slow items?',
        'Show my low-stock and stock-out risks',
      ];
    case 'rider':
      return [
        'Are there any deliveries available right now?',
        'Any delivery tasks near Banani or Dhanmondi?',
        'Any orders from Hearth & Bun or Forno Bianco?',
        'Show my active deliveries, earnings, and rating',
      ];
    case 'customer':
    default:
      return [
        'I want a juicy burger under ৳400 near Banani',
        'Recommend a cheesy pizza or spicy rice bowl',
        'Show me sweet desserts or cold drinks under ৳300',
        'What promo codes are ending soonest?',
      ];
  }
}

async function handleCustomerAi(message) {
  const [foods, restaurants, activeOffers] = await Promise.all([
    foodRepository.findAll(),
    foodRepository.findAllRestaurants(),
    offerRepository.findActive(),
  ]);

  const restMap = new Map(restaurants.map((r) => [r._id, r]));
  const lower = message.toLowerCase();

  // Handle promo-specific customer questions directly
  if (/\b(promo|coupon|offer|discount|code)\b/.test(lower) && !/\b(burger|pizza|bowl|rice|dessert|drink|food|eat|hungry)\b/.test(lower)) {
    if (activeOffers.length === 0) {
      return {
        reply: 'There are no active promo codes right now. Check back soon for limited-time offers!',
        cards: [],
        metrics: [],
      };
    }
    const lines = activeOffers.map((o, idx) => {
      const hrs = Math.max(1, Math.round((new Date(o.expiresAt).getTime() - Date.now()) / 3600000));
      const tag = idx === 0 ? ' (Ending Soonest)' : '';
      return `• **${o.code}**${tag} — ${o.title} (min order ৳${o.minOrderAmount}, ~${hrs < 48 ? `${hrs}h` : `${Math.round(hrs / 24)}d`} left)`;
    });
    return {
      reply: `Here are the active promo codes ranked by shortest time remaining (remember you can apply 1 promo code per order at checkout):\n\n${lines.join('\n')}`,
      cards: [],
      metrics: [{ label: 'Active Promos', value: String(activeOffers.length) }],
    };
  }

  const { minPrice, maxPrice } = parsePriceBounds(message);
  const requestedAreas = detectAreas(message);
  const tokens = lower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !['want', 'need', 'give', 'show', 'find', 'near', 'under', 'below', 'price', 'range', 'area', 'food', 'some', 'with', 'this', 'that', 'from', 'around'].includes(t));

  // Expand taste-bud terms
  const expandedTerms = new Set(tokens);
  for (const t of tokens) {
    if (TASTE_SYNONYMS[t]) {
      TASTE_SYNONYMS[t].forEach((syn) => expandedTerms.add(syn));
    }
  }

  const scored = foods.map((food) => {
    const rest = restMap.get(food.restaurantId);
    const restAddress = (rest?.address || '').toLowerCase();
    const restOpen = rest ? rest.isOpen !== false : true;
    const haystack = `${food.name} ${food.category} ${food.description} ${food.restaurantName} ${rest?.cuisine || ''}`.toLowerCase();

    let score = 0;
    const reasons = [];

    // Taste / keyword matching
    let termHits = 0;
    for (const term of expandedTerms) {
      if (haystack.includes(term)) {
        termHits += 1;
        score += tokens.includes(term) ? 4 : 2;
      }
    }
    if (termHits > 0) reasons.push('Matches your taste preferences');

    // Area matching
    let areaMatched = true;
    if (requestedAreas.length > 0) {
      const specificAreas = requestedAreas.filter((a) => a !== 'dhaka');
      const checkList = specificAreas.length > 0 ? specificAreas : requestedAreas;
      areaMatched = checkList.some((area) => restAddress.includes(area));
      if (areaMatched) {
        score += 5;
        reasons.push(`Located in ${rest?.address || 'your area'}`);
      } else {
        score -= 6;
      }
    }

    // Price matching
    let priceMatched = true;
    if (minPrice !== null && food.price < minPrice) priceMatched = false;
    if (maxPrice !== null && food.price > maxPrice) priceMatched = false;
    if (minPrice !== null || maxPrice !== null) {
      if (priceMatched) {
        score += 4;
        reasons.push(`Fits your budget (৳${food.price})`);
      } else {
        score -= 8;
      }
    }

    // Availability & rating boost
    const inStock = food.isAvailable && (Number(food.stock) || 0) > 0 && restOpen;
    if (inStock) {
      score += 2;
    } else {
      score -= 5;
    }
    if (food.ratingAvg >= 4.5) score += 1.5;

    return { food, rest, score, inStock, areaMatched, priceMatched, termHits, reasons };
  });

  // Keep relevant matches
  const hasExplicitFilter = expandedTerms.size > 0 || minPrice !== null || maxPrice !== null || requestedAreas.length > 0;
  let matches = scored
    .filter((item) => {
      if (!hasExplicitFilter) return item.inStock;
      if (minPrice !== null || maxPrice !== null) {
        if (!item.priceMatched) return false;
      }
      if (requestedAreas.some((a) => a !== 'dhaka') && !item.areaMatched) {
        return false;
      }
      if (expandedTerms.size > 0 && item.termHits === 0 && requestedAreas.length === 0 && minPrice === null && maxPrice === null) {
        return false;
      }
      return item.score > 0;
    })
    .sort((a, b) => b.score - a.score || b.food.ratingAvg - a.food.ratingAvg)
    .slice(0, 4);

  if (matches.length === 0) {
    // Graceful closest suggestion if strict filter had 0 results
    const inStockTop = scored
      .filter((s) => s.inStock)
      .sort((a, b) => b.food.ratingAvg - a.food.ratingAvg)
      .slice(0, 3);
    return {
      reply: `I couldn't find an exact dish matching all of your filters${maxPrice ? ` (under ৳${maxPrice})` : ''}${requestedAreas.length ? ` near ${requestedAreas.join(', ')}` : ''}. Here are our highest-rated available dishes right now that you might enjoy instead:`,
      cards: inStockTop.map(({ food, rest }) => ({
        type: 'food',
        id: food._id,
        title: food.name,
        subtitle: `${food.restaurantName} · ${rest?.address || 'Dhaka'}`,
        meta: `৳${food.price} · ${food.stock} in stock · ★ ${food.ratingAvg || 'New'}`,
        image: food.image,
        href: `/foods/${food._id}`,
      })),
      metrics: [],
    };
  }

  const topPromo = activeOffers[0];
  const promoNote = topPromo
    ? `\n\nTip: Use **${topPromo.code}** (${topPromo.title}, min ৳${topPromo.minOrderAmount}) at checkout before it expires.`
    : '';

  const bulletSummary = matches
    .map(
      ({ food, rest, inStock }) =>
        `• **${food.name}** at ${food.restaurantName} (${rest?.address || 'Dhaka'}) — **৳${food.price}**, ${
          inStock ? `${food.stock} in stock` : 'currently Stock Out'
        }${food.ratingCount > 0 ? `, ★ ${food.ratingAvg}` : ''}`
    )
    .join('\n');

  return {
    reply: `Based on your cravings${maxPrice ? ` within ৳${maxPrice}` : ''}${requestedAreas.length ? ` near ${requestedAreas.join(', ')}` : ''}, here are the best live matches from our menu:\n\n${bulletSummary}${promoNote}`,
    cards: matches.map(({ food, rest, inStock }) => ({
      type: 'food',
      id: food._id,
      title: food.name,
      subtitle: `${food.restaurantName} · ${rest?.address || 'Dhaka'}`,
      meta: `৳${food.price} · ${inStock ? `${food.stock} left` : 'Stock Out'} · ★ ${food.ratingAvg || 'New'}`,
      image: food.image,
      href: `/foods/${food._id}`,
    })),
    metrics: [
      { label: 'Matches Found', value: String(matches.length) },
      { label: 'Lowest Price', value: `৳${Math.min(...matches.map((m) => m.food.price))}` },
    ],
  };
}

async function handleRiderAi(user, message) {
  const [rider, availableTasks, myOrders, restaurants, riderReviews] = await Promise.all([
    userRepository.findById(user._id),
    orderRepository.findAvailableTasksForRiders(),
    orderRepository.findByRiderId(user._id),
    foodRepository.findAllRestaurants(),
    reviewRepository.findRiderReviewsByRiderId(user._id),
  ]);

  const restById = new Map(restaurants.map((r) => [r._id, r]));
  const lower = message.toLowerCase();
  const requestedAreas = detectAreas(message).filter((a) => a !== 'dhaka');
  const requestedRestaurant = restaurants.find((r) => lower.includes(r.name.toLowerCase()));

  const enrichedTasks = availableTasks.map((order) => {
    const pickups = order.items.map((item) => {
      const rest = restById.get(item.restaurantId) || restaurants.find((r) => r.name === item.restaurantName);
      return {
        name: rest?.name || item.restaurantName,
        address: rest?.address || 'Dhaka',
      };
    });
    const uniquePickups = pickups.filter(
      (p, idx, arr) => arr.findIndex((x) => x.name === p.name) === idx
    );
    return { order, pickups: uniquePickups };
  });

  const activeDeliveries = myOrders.filter((o) => o.status !== 'delivered');
  const completedDeliveries = myOrders.filter((o) => o.status === 'delivered');
  const totalEarnings = completedDeliveries.reduce((sum, o) => sum + (Number(o.deliveryFee) || 0), 0);

  // Earnings / performance / active delivery query
  if (/\b(earning|income|rating|review|completed|active|my delivery|my deliveries|stats)\b/.test(lower) && !/\b(available|near|from)\b/.test(lower)) {
    const latestReview = riderReviews[0];
    return {
      reply: `Here is your live rider summary (${rider?.isAvailable === false ? 'Currently Offline' : 'Online & Available'}):\n\n• **Active Deliveries:** ${activeDeliveries.length}\n• **Completed Deliveries:** ${completedDeliveries.length}\n• **Total Delivery Earnings:** ৳${totalEarnings}\n• **Customer Rating:** ${rider?.ratingCount ? `★ ${rider.ratingAvg} (${rider.ratingCount} reviews)` : 'No ratings yet'}${latestReview ? `\n• **Latest Feedback:** "${latestReview.comment}" (${latestReview.rating}/5)` : ''}`,
      cards: activeDeliveries.map((o) => ({
        type: 'order',
        id: o._id,
        title: `${o.orderNumber} · ${o.status.replace(/_/g, ' ')}`,
        subtitle: `Drop-off: ${o.deliveryAddress.street}, ${o.deliveryAddress.city}`,
        meta: `Fee ৳${o.deliveryFee}`,
        href: '/rider',
      })),
      metrics: [
        { label: 'Active', value: String(activeDeliveries.length) },
        { label: 'Earnings', value: `৳${totalEarnings}` },
        { label: 'Rating', value: rider?.ratingCount ? `★ ${rider.ratingAvg}` : 'New' },
      ],
    };
  }

  // Filter available tasks by area or restaurant name
  let matchedTasks = enrichedTasks;
  if (requestedAreas.length > 0) {
    matchedTasks = matchedTasks.filter(({ order, pickups }) => {
      const drop = `${order.deliveryAddress.street} ${order.deliveryAddress.city}`.toLowerCase();
      const pick = pickups.map((p) => p.address.toLowerCase()).join(' ');
      return requestedAreas.some((a) => drop.includes(a) || pick.includes(a));
    });
  }
  if (requestedRestaurant) {
    matchedTasks = matchedTasks.filter(({ pickups }) =>
      pickups.some((p) => p.name.toLowerCase() === requestedRestaurant.name.toLowerCase())
    );
  }

  const offlineWarning =
    rider?.isAvailable === false
      ? ' Note: Your status is currently **Offline** — switch to **Online** on the Rider Dashboard to accept tasks.'
      : '';

  if (matchedTasks.length === 0) {
    const scopeText = requestedRestaurant
      ? `from **${requestedRestaurant.name}**`
      : requestedAreas.length > 0
        ? `near **${requestedAreas.join(', ')}**`
        : 'right now';
    return {
      reply: `There are currently **0 available delivery tasks** ${scopeText} (${availableTasks.length} total preparing orders open platform-wide). As soon as a restaurant starts preparing a paid order, it will appear on your Rider Dashboard in real time.${offlineWarning}`,
      cards: [],
      metrics: [
        { label: 'Open Nearby', value: String(availableTasks.length) },
        { label: 'Your Active', value: String(activeDeliveries.length) },
      ],
    };
  }

  const lines = matchedTasks.map(({ order, pickups }) => {
    const pickupText = pickups.map((p) => `${p.name} (${p.address})`).join(', ');
    return `• **${order.orderNumber}** — Pickup: ${pickupText} → Drop-off: ${order.deliveryAddress.street}, ${order.deliveryAddress.city} (**৳${order.deliveryFee} payout**)`;
  });

  return {
    reply: `Found **${matchedTasks.length}** available delivery ${matchedTasks.length === 1 ? 'task' : 'tasks'} ready for pickup:${offlineWarning}\n\n${lines.join('\n')}\n\nHead to your **Rider Dashboard** to accept a task before another rider claims it.`,
    cards: matchedTasks.slice(0, 4).map(({ order, pickups }) => ({
      type: 'order',
      id: order._id,
      title: `${order.orderNumber} · ৳${order.deliveryFee} fee`,
      subtitle: `Pickup: ${pickups[0]?.name || 'Kitchen'} → ${order.deliveryAddress.street}`,
      meta: `${order.items.length} item(s) · Preparing`,
      href: '/rider',
    })),
    metrics: [
      { label: 'Matching Tasks', value: String(matchedTasks.length) },
      { label: 'Your Active', value: String(activeDeliveries.length) },
    ],
  };
}

function computeDishSales(foods, orders) {
  const salesMap = new Map(
    foods.map((f) => [
      f._id,
      { food: f, unitsSold: 0, revenue: 0 },
    ])
  );

  for (const order of orders) {
    if (order.paymentStatus !== 'paid' && order.status !== 'delivered') continue;
    for (const item of order.items) {
      const entry = salesMap.get(item.foodId);
      if (entry) {
        entry.unitsSold += Number(item.quantity) || 1;
        entry.revenue += (Number(item.price) || 0) * (Number(item.quantity) || 1);
      }
    }
  }

  return [...salesMap.values()];
}

async function handleOwnerAi(user, message) {
  const restaurants = await foodRepository.findRestaurantsByOwner(user._id);
  const restIds = restaurants.map((r) => r._id);
  const foods = await foodRepository.findByRestaurantIds(restIds);
  const foodIds = foods.map((f) => f._id);

  const [orders, reviews, offers] = await Promise.all([
    orderRepository.findByRestaurantIds(restIds, { paidOnly: true }),
    reviewRepository.findByFoodIds(foodIds),
    offerRepository.findActive(),
  ]);

  const totalRevenue = orders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
  const avgOrderValue = orders.length > 0 ? Math.round(totalRevenue / orders.length) : 0;
  const salesList = computeDishSales(foods, orders);
  const topSellers = [...salesList].filter((s) => s.unitsSold > 0).sort((a, b) => b.unitsSold - a.unitsSold || b.revenue - a.revenue);
  const zeroSellers = salesList.filter((s) => s.unitsSold === 0);
  const outOfStock = foods.filter((f) => (Number(f.stock) || 0) <= 0 || !f.isAvailable);
  const lowStock = foods.filter((f) => f.stock > 0 && f.stock <= 3);
  const avgRating =
    reviews.length > 0
      ? Number((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1))
      : 0;

  const lines = [];
  lines.push(
    `**Your Kitchen Performance (${restaurants.map((r) => r.name).join(', ')}):**\n• Paid Orders: **${orders.length}** · Total Revenue: **৳${totalRevenue.toLocaleString()}** · Avg Order: **৳${avgOrderValue}** · Customer Rating: **${avgRating ? `★ ${avgRating} (${reviews.length} reviews)` : 'No reviews yet'}**`
  );

  if (topSellers.length > 0) {
    lines.push(
      `**Best-Selling Items:**\n${topSellers
        .slice(0, 3)
        .map((s) => `• ${s.food.name} — **${s.unitsSold} sold** (৳${s.revenue} revenue, ${s.food.stock} in stock)`)
        .join('\n')}`
    );
  } else {
    lines.push('**Best-Selling Items:** No paid orders recorded for your dishes yet.');
  }

  if (zeroSellers.length > 0) {
    lines.push(
      `**Slow / Unsold Items (${zeroSellers.length}):** ${zeroSellers
        .slice(0, 4)
        .map((s) => `${s.food.name} (৳${s.food.price})`)
        .join(', ')}`
    );
  }

  if (outOfStock.length > 0 || lowStock.length > 0) {
    lines.push(
      `**Inventory Alerts:** ${outOfStock.length} Stock Out (${outOfStock.map((f) => f.name).join(', ') || 'none'}) · ${lowStock.length} Low Stock (${lowStock.map((f) => `${f.name}: ${f.stock} left`).join(', ') || 'none'})`
    );
  }

  // Actionable growth recommendations
  const tips = [];
  if (outOfStock.length > 0) {
    tips.push(`Restock **${outOfStock[0].name}** immediately so you don't lose active buyers.`);
  } else if (lowStock.length > 0) {
    tips.push(`Replenish **${lowStock[0].name}** (${lowStock[0].stock} left) before peak hours.`);
  }
  if (zeroSellers.length > 0) {
    tips.push(
      `Launch a 2–4 hour **Ending Soon** flash promo (e.g. 15% off) targeting slow movers like **${zeroSellers[0].food.name}** — short-window promos are ranked #1 and highlighted to customers.`
    );
  }
  if (topSellers.length > 0) {
    tips.push(
      `Pair your best-seller **${topSellers[0].food.name}** with high-margin drinks/desserts by setting a minimum order threshold slightly above ৳${avgOrderValue || 350}.`
    );
  }
  if (offers.length === 0) {
    tips.push('Create an active promo code under your Promo Offers tab to appear on the storefront home banner.');
  }

  lines.push(`**How to Attract More Customers:**\n${tips.map((t) => `• ${t}`).join('\n')}`);

  return {
    reply: lines.join('\n\n'),
    cards: [],
    metrics: [
      { label: 'Revenue', value: `৳${totalRevenue.toLocaleString()}` },
      { label: 'Paid Orders', value: String(orders.length) },
      { label: 'Stock Alerts', value: `${outOfStock.length} out / ${lowStock.length} low` },
    ],
  };
}

async function handleAdminAi(message) {
  const [users, restaurants, foods, orders, offers, payments, riderReviews, reports] =
    await Promise.all([
      userRepository.findAll(),
      foodRepository.findAllRestaurants(),
      foodRepository.findAll(),
      orderRepository.findAll(),
      offerRepository.findAll(),
      paymentRepository.findAll(),
      reviewRepository.findAllRiderReviews(),
      reportRepository.findAll(),
    ]);

  const paidOrders = orders.filter((o) => o.paymentStatus === 'paid' || o.status === 'delivered');
  const totalRevenue = paidOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
  const failedPayments = payments.filter((p) => p.status === 'failed');
  const activeOrders = orders.filter((o) => o.status !== 'delivered');
  const stuckPreparingNoRider = orders.filter(
    (o) => o.paymentStatus === 'paid' && o.status === 'preparing' && !o.riderId
  );

  // Dish performance
  const salesList = computeDishSales(foods, orders);
  const bestFoods = [...salesList].filter((s) => s.unitsSold > 0).sort((a, b) => b.unitsSold - a.unitsSold || b.revenue - a.revenue);
  const unsoldFoods = salesList.filter((s) => s.unitsSold === 0);
  const outOfStockFoods = foods.filter((f) => (Number(f.stock) || 0) <= 0 || !f.isAvailable);

  // Restaurant performance
  const restPerf = restaurants.map((r) => {
    const restFoods = foods.filter((f) => f.restaurantId === r._id);
    const restFoodIds = new Set(restFoods.map((f) => f._id));
    let units = 0;
    let rev = 0;
    for (const o of paidOrders) {
      for (const item of o.items) {
        if (item.restaurantId === r._id || restFoodIds.has(item.foodId)) {
          units += item.quantity;
          rev += item.price * item.quantity;
        }
      }
    }
    const oos = restFoods.filter((f) => (Number(f.stock) || 0) <= 0 || !f.isAvailable).length;
    const rated = restFoods.filter((f) => f.ratingCount > 0);
    const avgRating =
      rated.length > 0
        ? Number((rated.reduce((s, f) => s + f.ratingAvg, 0) / rated.length).toFixed(1))
        : 0;
    return { restaurant: r, units, rev, oos, avgRating };
  });
  restPerf.sort((a, b) => b.rev - a.rev || b.avgRating - a.avgRating);

  // Rider performance
  const riders = users.filter((u) => u.role === 'rider');
  const riderPerf = riders.map((r) => {
    const deliveredCount = orders.filter((o) => o.riderId === r._id && o.status === 'delivered').length;
    const activeCount = orders.filter((o) => o.riderId === r._id && o.status !== 'delivered').length;
    const reviewsCount = riderReviews.filter((rv) => rv.riderId === r._id).length;
    return {
      rider: r,
      deliveredCount,
      activeCount,
      ratingAvg: r.ratingAvg || 0,
      reviewsCount,
    };
  });
  riderPerf.sort((a, b) => b.deliveredCount - a.deliveredCount || b.ratingAvg - a.ratingAvg);

  const issues = [];
  if (outOfStockFoods.length > 0) {
    issues.push(`${outOfStockFoods.length} menu item(s) are **Stock Out**: ${outOfStockFoods.map((f) => f.name).join(', ')}`);
  }
  if (stuckPreparingNoRider.length > 0) {
    issues.push(`${stuckPreparingNoRider.length} paid order(s) are in **Preparing** waiting for a rider.`);
  }
  if (failedPayments.length > 0) {
    issues.push(`${failedPayments.length} failed payment attempt(s) logged in SSLCommerz Sandbox.`);
  }
  const offlineRiders = riders.filter((r) => r.isAvailable === false);
  if (offlineRiders.length > 0) {
    issues.push(`${offlineRiders.length} rider(s) currently **Offline**: ${offlineRiders.map((r) => r.name).join(', ')}`);
  }
  const lowRatedRiders = riderPerf.filter((rp) => rp.ratingAvg > 0 && rp.ratingAvg < 4.0);
  if (lowRatedRiders.length > 0) {
    issues.push(`Low-rated rider alert: ${lowRatedRiders.map((rp) => `${rp.rider.name} (★ ${rp.ratingAvg})`).join(', ')}`);
  }
  const openReports = reports.filter((r) => r.status === 'open');
  if (openReports.length > 0) {
    issues.push(
      `${openReports.length} open user complaint/report(s) awaiting moderation (${openReports
        .slice(0, 3)
        .map((r) => `${r.reporterRole} reported ${r.targetType} ${r.targetName}`)
        .join('; ')})`
    );
  }
  const now = Date.now();
  const activePromos = offers.filter((o) => o.isActive && new Date(o.expiresAt).getTime() > now);
  if (activePromos.length === 0) {
    issues.push('No active promo codes currently running.');
  }

  const sections = [];
  sections.push(
    `**Platform Executive Summary:**\n• Revenue: **৳${totalRevenue.toLocaleString()}** across **${paidOrders.length}** paid orders (${activeOrders.length} active)\n• Catalog: **${foods.length}** dishes across **${restaurants.length}** kitchens · **${users.length}** total users · **${activePromos.length}** active promos`
  );

  sections.push(
    `**Food Sales Analysis:**\n• **Top Sellers:** ${
      bestFoods.length > 0
        ? bestFoods.slice(0, 3).map((b) => `${b.food.name} (${b.unitsSold} sold, ৳${b.revenue})`).join('; ')
        : 'No paid dish sales yet'
    }\n• **Not Selling (${unsoldFoods.length} items):** ${
      unsoldFoods.slice(0, 4).map((u) => u.food.name).join(', ') || 'All items have sales!'
    }\n• **Growth Lever:** Feature top-rated unsold items with a 3-hour flash promo (ranked #1 on Home & Checkout) and bundle drinks with mains to raise average order value.`
  );

  sections.push(
    `**Restaurants Performance:**\n${restPerf
      .map(
        (rp) =>
          `• **${rp.restaurant.name}** (${rp.restaurant.isOpen ? 'Open' : 'Closed'}) — ৳${rp.rev} sales, ${rp.units} units, ★ ${rp.avgRating || 'N/A'}${rp.oos > 0 ? `, ⚠ ${rp.oos} stock-out` : ''}`
      )
      .join('\n')}`
  );

  sections.push(
    `**Riders Performance:**\n${riderPerf
      .map(
        (rp) =>
          `• **${rp.rider.name}** (${rp.rider.isAvailable === false ? 'Offline' : 'Online'}) — ${rp.deliveredCount} delivered, ${rp.activeCount} active, ★ ${rp.ratingAvg || 'New'}`
      )
      .join('\n')}`
  );

  sections.push(
    `**Operational Issues & Action Items:**\n${
      issues.length > 0 ? issues.map((i) => `• ${i}`).join('\n') : '• All systems healthy — no critical stock-outs, stuck orders, or rider alerts.'
    }`
  );

  return {
    reply: sections.join('\n\n'),
    cards: [],
    metrics: [
      { label: 'Revenue', value: `৳${totalRevenue.toLocaleString()}` },
      { label: 'Orders', value: `${orders.length} (${activeOrders.length} active)` },
      { label: 'Open Issues', value: String(issues.length) },
    ],
  };
}

async function optionalGeminiPolish({ role, message, groundedResult }) {
  if (!env.geminiApiKey) return groundedResult;
  const modelsToTry = [env.geminiModel || 'gemini-3.5-flash-lite', 'gemini-3.8-flash'];

  for (const model of modelsToTry) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;
      const systemPrompt = `You are HungryBeast's strictly role-scoped AI assistant for role "${role}".
Using ONLY the verified live database facts below, write a clear, accurate, concise response that directly answers the user's question.
Rules:
- NEVER invent dishes, prices, stock numbers, areas, riders, revenue, or user details not in the verified context.
- Keep formatting clean with short bullet points and **bold** highlights where helpful.
- Respect privacy boundaries for role "${role}".`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `${systemPrompt}\n\nUser Question: ${message}\n\nVerified Live Database Context:\n${groundedResult.reply}`,
                },
              ],
            },
          ],
          generationConfig: { temperature: 0.3, maxOutputTokens: 900 },
        }),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const polished = parts
        .filter((p) => !p.thought && typeof p.text === 'string')
        .map((p) => p.text)
        .join('')
        .trim();
      if (polished) {
        return { ...groundedResult, reply: polished, aiEngine: `gemini:${model}+grounded` };
      }
    } catch {
      // Try next model or fall back to deterministic grounded reply
    }
  }

  return groundedResult;
}

async function askAssistant({ user, message }) {
  const role = user?.role || 'customer';
  const trimmed = String(message || '').trim();
  if (!trimmed) {
    const err = new Error('Please enter a question for the AI assistant.');
    err.statusCode = 400;
    throw err;
  }

  const guardRefusal = checkPrivacyAndRoleGuard(role, trimmed);
  if (guardRefusal) {
    return {
      role,
      reply: guardRefusal,
      cards: [],
      metrics: [],
      blockedByPolicy: true,
      suggestions: getSuggestionsForRole(role),
    };
  }

  let grounded;
  switch (role) {
    case 'admin':
      grounded = await handleAdminAi(trimmed);
      break;
    case 'restaurant_owner':
      grounded = await handleOwnerAi(user, trimmed);
      break;
    case 'rider':
      grounded = await handleRiderAi(user, trimmed);
      break;
    case 'customer':
    default:
      grounded = await handleCustomerAi(trimmed);
      break;
  }

  const finalResult = await optionalGeminiPolish({
    role,
    message: trimmed,
    groundedResult: grounded,
  });

  return {
    role,
    ...finalResult,
    suggestions: getSuggestionsForRole(role),
  };
}

module.exports = {
  askAssistant,
  getSuggestionsForRole,
};
