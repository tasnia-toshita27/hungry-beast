const crypto = require('crypto');
const bcrypt = require('bcryptjs');

function generateObjectId() {
  return crypto.randomBytes(12).toString('hex');
}

const DEMO_PASSWORD_HASH = bcrypt.hashSync('password123', 10);
const now = new Date();
const daysAgo = (d) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000).toISOString();
const hoursAgo = (h) => new Date(now.getTime() - h * 60 * 60 * 1000).toISOString();
const hoursFromNow = (h) => new Date(now.getTime() + h * 60 * 60 * 1000).toISOString();
const daysFromNow = (d) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000).toISOString();

const users = [
  {
    _id: '65f1a0000000000000000001',
    name: 'Amina Rahman',
    email: 'customer@demo.com',
    passwordHash: DEMO_PASSWORD_HASH,
    role: 'customer',
    phone: '+880 1711-000101',
    createdAt: daysAgo(30),
    updatedAt: daysAgo(30),
  },
  {
    _id: '65f1a0000000000000000002',
    name: 'System Admin',
    email: 'admin@demo.com',
    passwordHash: DEMO_PASSWORD_HASH,
    role: 'admin',
    phone: '+880 1711-000102',
    createdAt: daysAgo(30),
    updatedAt: daysAgo(30),
  },
  {
    _id: '65f1a0000000000000000003',
    name: 'Tariq Hasan',
    email: 'owner@demo.com',
    passwordHash: DEMO_PASSWORD_HASH,
    role: 'restaurant_owner',
    phone: '+880 1711-000103',
    createdAt: daysAgo(30),
    updatedAt: daysAgo(30),
  },
  {
    _id: '65f1a0000000000000000004',
    name: 'Rafiq Islam',
    email: 'rider@demo.com',
    passwordHash: DEMO_PASSWORD_HASH,
    role: 'rider',
    phone: '+880 1711-000104',
    isAvailable: true,
    zone: 'Dhanmondi & Banani',
    vehicleType: 'Motorbike',
    distanceKm: 1.2,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: daysAgo(30),
    updatedAt: daysAgo(30),
  },
  {
    _id: '65f1a0000000000000000005',
    name: 'Kamrul Hasan',
    email: 'rider2@demo.com',
    passwordHash: DEMO_PASSWORD_HASH,
    role: 'rider',
    phone: '+880 1711-000105',
    isAvailable: true,
    zone: 'Gulshan & Banani',
    vehicleType: 'E-Bike',
    distanceKm: 1.8,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: daysAgo(25),
    updatedAt: daysAgo(25),
  },
];

const restaurants = [
  {
    _id: '65f1b0000000000000000001',
    ownerId: '65f1a0000000000000000003',
    name: 'Hearth & Bun',
    cuisine: 'Burgers & Grill',
    address: 'House 14, Road 11, Banani, Dhaka',
    lat: 23.7937,
    lng: 90.4066,
    isOpen: true,
    createdAt: daysAgo(28),
    updatedAt: daysAgo(28),
  },
  {
    _id: '65f1b0000000000000000002',
    ownerId: '65f1a0000000000000000003',
    name: 'Forno Bianco',
    cuisine: 'Artisan Pizza',
    address: 'Plot 22, Gulshan Avenue, Dhaka',
    lat: 23.7925,
    lng: 90.4152,
    isOpen: true,
    createdAt: daysAgo(26),
    updatedAt: daysAgo(26),
  },
  {
    _id: '65f1b0000000000000000003',
    ownerId: '65f1a0000000000000000003',
    name: 'Saffron Bowl Co.',
    cuisine: 'Rice & Bowls',
    address: 'Road 27, Dhanmondi, Dhaka',
    lat: 23.7511,
    lng: 90.3736,
    isOpen: true,
    createdAt: daysAgo(25),
    updatedAt: daysAgo(25),
  },
  {
    _id: '65f1b0000000000000000004',
    ownerId: '65f1a0000000000000000003',
    name: 'Atelier Sweet & Brew',
    cuisine: 'Desserts & Drinks',
    address: 'Block C, Uttara Sector 7, Dhaka',
    lat: 23.8685,
    lng: 90.3995,
    isOpen: true,
    createdAt: daysAgo(20),
    updatedAt: daysAgo(20),
  },
];

const foods = [
  {
    _id: '65f1c0000000000000000001',
    restaurantId: '65f1b0000000000000000001',
    restaurantName: 'Hearth & Bun',
    name: 'Classic Smash Cheeseburger',
    category: 'Burgers',
    description:
      'Double seared beef patty, aged cheddar, house pickles, caramelized onions, and smoked pepper mayo on a toasted brioche bun.',
    price: 360,
    stock: 3,
    image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=80',
    isAvailable: true,
    isFeatured: true,
    prepTimeMinutes: 18,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: daysAgo(20),
    updatedAt: daysAgo(20),
  },
  {
    _id: '65f1c0000000000000000002',
    restaurantId: '65f1b0000000000000000001',
    restaurantName: 'Hearth & Bun',
    name: 'Crispy Buttermilk Chicken Burger',
    category: 'Burgers',
    description:
      'Crunchy spiced chicken thigh, shaved cabbage slaw, dill pickles, and garlic herb aioli inside a soft potato bun.',
    price: 320,
    stock: 6,
    image: 'https://images.unsplash.com/photo-1606755962773-d324e0a13086?auto=format&fit=crop&w=900&q=80',
    isAvailable: true,
    isFeatured: false,
    prepTimeMinutes: 16,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: daysAgo(19),
    updatedAt: daysAgo(19),
  },
  {
    _id: '65f1c0000000000000000003',
    restaurantId: '65f1b0000000000000000001',
    restaurantName: 'Hearth & Bun',
    name: 'Truffle Mushroom Swiss Burger',
    category: 'Burgers',
    description:
      'Flame-grilled beef patty topped with roasted cremini mushrooms, melted Swiss cheese, and light truffle emulsion.',
    price: 440,
    stock: 4,
    image: 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=900&q=80',
    isAvailable: true,
    isFeatured: true,
    prepTimeMinutes: 20,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: daysAgo(18),
    updatedAt: daysAgo(18),
  },
  {
    _id: '65f1c0000000000000000004',
    restaurantId: '65f1b0000000000000000002',
    restaurantName: 'Forno Bianco',
    name: 'Margherita Classica 12"',
    category: 'Pizza',
    description:
      '48-hour fermented sourdough crust, crushed San Marzano tomatoes, fresh mozzarella, sweet basil leaves, and extra-virgin olive oil.',
    price: 540,
    stock: 8,
    image: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=900&q=80',
    isAvailable: true,
    isFeatured: true,
    prepTimeMinutes: 22,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: daysAgo(17),
    updatedAt: daysAgo(17),
  },
  {
    _id: '65f1c0000000000000000005',
    restaurantId: '65f1b0000000000000000002',
    restaurantName: 'Forno Bianco',
    name: 'Smoked Pepperoni & Hot Honey',
    category: 'Pizza',
    description:
      'Crisp beef pepperoni cups over house tomato sauce and fior di latte, finished with chili-infused wildflower honey.',
    price: 640,
    stock: 5,
    image: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=900&q=80',
    isAvailable: true,
    isFeatured: true,
    prepTimeMinutes: 24,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: daysAgo(16),
    updatedAt: daysAgo(16),
  },
  {
    _id: '65f1c0000000000000000006',
    restaurantId: '65f1b0000000000000000002',
    restaurantName: 'Forno Bianco',
    name: 'Roasted Garlic & Wild Mushroom Pizza',
    category: 'Pizza',
    description:
      'White cream base, thyme-roasted mushrooms, confit garlic cloves, mozzarella, and shaved parmesan.',
    price: 590,
    stock: 7,
    image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=900&q=80',
    isAvailable: true,
    isFeatured: false,
    prepTimeMinutes: 22,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: daysAgo(15),
    updatedAt: daysAgo(15),
  },
  {
    _id: '65f1c0000000000000000007',
    restaurantId: '65f1b0000000000000000003',
    restaurantName: 'Saffron Bowl Co.',
    name: 'Chargrilled Teriyaki Chicken Bowl',
    category: 'Rice & Bowls',
    description:
      'Steamed jasmine rice, glazed chargrilled chicken, sesame cucumber salad, soft-boiled egg, and toasted nori.',
    price: 380,
    stock: 10,
    image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80',
    isAvailable: true,
    isFeatured: true,
    prepTimeMinutes: 15,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: daysAgo(14),
    updatedAt: daysAgo(14),
  },
  {
    _id: '65f1c0000000000000000008',
    restaurantId: '65f1b0000000000000000003',
    restaurantName: 'Saffron Bowl Co.',
    name: 'Slow-Braised Beef Bibimbap',
    category: 'Rice & Bowls',
    description:
      'Warm short-grain rice topped with savory braised beef, sauteed spinach, pickled carrots, bean sprouts, and gochujang sauce.',
    price: 450,
    stock: 6,
    image: 'https://images.unsplash.com/photo-1553163147-622ab57be1c7?auto=format&fit=crop&w=900&q=80',
    isAvailable: true,
    isFeatured: false,
    prepTimeMinutes: 20,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: daysAgo(13),
    updatedAt: daysAgo(13),
  },
  {
    _id: '65f1c0000000000000000009',
    restaurantId: '65f1b0000000000000000003',
    restaurantName: 'Saffron Bowl Co.',
    name: 'Spiced Chickpea & Halloumi Bowl',
    category: 'Rice & Bowls',
    description:
      'Saffron pilaf, roasted cumin chickpeas, seared halloumi, cherry tomatoes, and lemon-tahini dressing.',
    price: 340,
    stock: 9,
    image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80',
    isAvailable: true,
    isFeatured: false,
    prepTimeMinutes: 14,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: daysAgo(12),
    updatedAt: daysAgo(12),
  },
  {
    _id: '65f1c0000000000000000010',
    restaurantId: '65f1b0000000000000000004',
    restaurantName: 'Atelier Sweet & Brew',
    name: 'Burnt Basque Cheesecake',
    category: 'Desserts',
    description:
      'Caramelized crust with a velvety, lightly sweetened vanilla custard center. Served chilled.',
    price: 290,
    stock: 5,
    image: 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=900&q=80',
    isAvailable: true,
    isFeatured: true,
    prepTimeMinutes: 10,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: daysAgo(11),
    updatedAt: daysAgo(11),
  },
  {
    _id: '65f1c0000000000000000011',
    restaurantId: '65f1b0000000000000000004',
    restaurantName: 'Atelier Sweet & Brew',
    name: 'Dark Chocolate Espresso Tiramisu',
    category: 'Desserts',
    description:
      'Savoiardi soaked in single-origin espresso, layered with whipped mascarpone and Dutch-process cocoa.',
    price: 310,
    stock: 4,
    image: 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=900&q=80',
    isAvailable: true,
    isFeatured: false,
    prepTimeMinutes: 10,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: daysAgo(10),
    updatedAt: daysAgo(10),
  },
  {
    _id: '65f1c0000000000000000012',
    restaurantId: '65f1b0000000000000000004',
    restaurantName: 'Atelier Sweet & Brew',
    name: 'Iced Matcha Oat Latte',
    category: 'Drinks',
    description:
      'Ceremonial-grade Uji matcha whisked to order over creamy chilled oat milk with a touch of raw cane syrup.',
    price: 220,
    stock: 12,
    image: 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=900&q=80',
    isAvailable: true,
    isFeatured: false,
    prepTimeMinutes: 6,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: daysAgo(9),
    updatedAt: daysAgo(9),
  },
  {
    _id: '65f1c0000000000000000013',
    restaurantId: '65f1b0000000000000000004',
    restaurantName: 'Atelier Sweet & Brew',
    name: 'Cold Brew Tonic with Yuzu',
    category: 'Drinks',
    description:
      '18-hour slow-steeped cold brew layered over crisp botanical tonic water and aromatic yuzu zest.',
    price: 190,
    stock: 10,
    image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=900&q=80',
    isAvailable: true,
    isFeatured: false,
    prepTimeMinutes: 5,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: daysAgo(8),
    updatedAt: daysAgo(8),
  },
  {
    _id: '65f1c0000000000000000014',
    restaurantId: '65f1b0000000000000000004',
    restaurantName: 'Atelier Sweet & Brew',
    name: 'Fresh Mint & Lime Cooler',
    category: 'Drinks',
    description:
      'Hand-pressed lime juice, muddled garden mint, sparkling mineral water, and crushed ice.',
    price: 140,
    stock: 15,
    image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=900&q=80',
    isAvailable: true,
    isFeatured: false,
    prepTimeMinutes: 5,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: daysAgo(7),
    updatedAt: daysAgo(7),
  },
];

const offers = [
  {
    _id: '65f1d0000000000000000001',
    code: 'WELCOME10',
    title: '10% off your order',
    description: 'Get 10% off (up to ৳150) on orders of ৳200 or more.',
    discountType: 'percentage',
    discountValue: 10,
    maxDiscount: 150,
    minOrderAmount: 200,
    durationValue: 30,
    durationUnit: 'days',
    isActive: true,
    expiresAt: daysFromNow(30),
    createdAt: daysAgo(20),
    updatedAt: daysAgo(20),
  },
  {
    _id: '65f1d0000000000000000002',
    code: 'FLAT50',
    title: 'Flat ৳50 off',
    description: 'Save ৳50 instantly on orders of ৳300 or more.',
    discountType: 'flat',
    discountValue: 50,
    maxDiscount: 50,
    minOrderAmount: 300,
    durationValue: 4,
    durationUnit: 'hours',
    isActive: true,
    expiresAt: hoursFromNow(4),
    createdAt: daysAgo(15),
    updatedAt: daysAgo(15),
  },
  {
    _id: '65f1d0000000000000000003',
    code: 'FEAST15',
    title: '15% off group orders',
    description: 'Get 15% off (up to ৳250) on orders of ৳700 or more.',
    discountType: 'percentage',
    discountValue: 15,
    maxDiscount: 250,
    minOrderAmount: 700,
    durationValue: 3,
    durationUnit: 'days',
    isActive: true,
    expiresAt: daysFromNow(3),
    createdAt: daysAgo(10),
    updatedAt: daysAgo(10),
  },
];

const orders = [
  {
    _id: '65f1e0000000000000000001',
    orderNumber: 'HB-1001',
    customerId: '65f1a0000000000000000001',
    items: [
      {
        foodId: '65f1c0000000000000000001',
        restaurantId: '65f1b0000000000000000001',
        name: 'Classic Smash Cheeseburger',
        restaurantName: 'Hearth & Bun',
        price: 360,
        quantity: 1,
        image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=80',
      },
      {
        foodId: '65f1c0000000000000000014',
        restaurantId: '65f1b0000000000000000004',
        name: 'Fresh Mint & Lime Cooler',
        restaurantName: 'Atelier Sweet & Brew',
        price: 140,
        quantity: 1,
        image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=900&q=80',
      },
    ],
    deliveryAddress: {
      fullName: 'Amina Rahman',
      phone: '+880 1711-000101',
      street: 'Apartment 4B, Road 7, Dhanmondi',
      city: 'Dhaka',
      notes: 'Ring the bell at the main gate.',
      lat: 23.7465,
      lng: 90.376,
    },
    promoCode: 'FLAT50',
    subtotal: 500,
    discount: 50,
    deliveryFee: 45,
    totalAmount: 495,
    status: 'delivered',
    paymentStatus: 'paid',
    paymentMethod: 'demo_card',
    riderId: '65f1a0000000000000000004',
    riderName: 'Rafiq Islam',
    riderPhone: '+880 1711-000104',
    riderAssignedAt: hoursAgo(27.4),
    handedOverAt: hoursAgo(27.1),
    deliveredAt: hoursAgo(26.7),
    statusHistory: [
      { status: 'pending', timestamp: hoursAgo(28), note: 'Order placed and paid by customer.' },
      { status: 'confirmed', timestamp: hoursAgo(27.8), note: 'Restaurant accepted the order.' },
      { status: 'preparing', timestamp: hoursAgo(27.5), note: 'Kitchen started preparing your food.' },
      { status: 'out_for_delivery', timestamp: hoursAgo(27.1), note: 'Food handed over to rider Rafiq Islam and left for delivery.' },
      { status: 'delivered', timestamp: hoursAgo(26.7), note: 'Order delivered to customer by Rafiq Islam.' },
    ],
    createdAt: hoursAgo(28),
    updatedAt: hoursAgo(26.7),
  },
];

const payments = [
  {
    _id: '65f1f0000000000000000001',
    orderId: '65f1e0000000000000000001',
    customerId: '65f1a0000000000000000001',
    provider: 'demo',
    method: 'demo_card',
    amount: 495,
    currency: 'BDT',
    status: 'paid',
    transactionRef: 'DEMO-1001-SEED',
    createdAt: hoursAgo(27.9),
    updatedAt: hoursAgo(27.9),
  },
];

const reviews = [
  {
    _id: '65f200000000000000000001',
    foodId: '65f1c0000000000000000001',
    orderId: '65f1e0000000000000000000',
    customerId: '65f1a0000000000000000001',
    customerName: 'Nadia Karim',
    rating: 5,
    comment: 'Crisp seared edges and the brioche stayed soft all the way through delivery.',
    createdAt: daysAgo(5),
    updatedAt: daysAgo(5),
  },
  {
    _id: '65f200000000000000000002',
    foodId: '65f1c0000000000000000001',
    orderId: '65f1e0000000000000000099',
    customerId: '65f1a0000000000000000099',
    customerName: 'Farhan Ahmed',
    rating: 4,
    comment: 'Great balance of pickles and smoked pepper mayo. Would order again.',
    createdAt: daysAgo(3),
    updatedAt: daysAgo(3),
  },
  {
    _id: '65f200000000000000000003',
    foodId: '65f1c0000000000000000004',
    orderId: '65f1e0000000000000000098',
    customerId: '65f1a0000000000000000098',
    customerName: 'Sadia Noor',
    rating: 5,
    comment: 'Light airy sourdough crust with fresh basil aroma. Easily my favorite Margherita.',
    createdAt: daysAgo(4),
    updatedAt: daysAgo(4),
  },
  {
    _id: '65f200000000000000000004',
    foodId: '65f1c0000000000000000005',
    orderId: '65f1e0000000000000000097',
    customerId: '65f1a0000000000000000097',
    customerName: 'Imran Chowdhury',
    rating: 5,
    comment: 'Hot honey with crispy pepperoni is an unbeatable sweet-heat combo.',
    createdAt: daysAgo(2),
    updatedAt: daysAgo(2),
  },
  {
    _id: '65f200000000000000000005',
    foodId: '65f1c0000000000000000007',
    orderId: '65f1e0000000000000000096',
    customerId: '65f1a0000000000000000096',
    customerName: 'Mehedi Hasan',
    rating: 4,
    comment: 'Generous portion, tender chicken, and the sesame cucumber keeps it super fresh.',
    createdAt: daysAgo(2),
    updatedAt: daysAgo(2),
  },
  {
    _id: '65f200000000000000000006',
    foodId: '65f1c0000000000000000010',
    orderId: '65f1e0000000000000000095',
    customerId: '65f1a0000000000000000095',
    customerName: 'Tasnim Jahan',
    rating: 5,
    comment: 'Creamy center and just the right caramelized bitterness on top.',
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },
  {
    _id: '65f200000000000000000007',
    foodId: '65f1c0000000000000000012',
    orderId: '65f1e0000000000000000094',
    customerId: '65f1a0000000000000000094',
    customerName: 'Zara Alam',
    rating: 5,
    comment: 'Smooth earthy matcha, not overly sweet. Arrived nicely chilled.',
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },
];

const riderReviews = [
  {
    _id: '65f210000000000000000001',
    riderId: '65f1a0000000000000000004',
    orderId: '65f1e0000000000000000090',
    customerId: '65f1a0000000000000000099',
    customerName: 'Farhan Ahmed',
    rating: 5,
    comment: 'Super polite and delivered the food piping hot right on time.',
    createdAt: daysAgo(2),
    updatedAt: daysAgo(2),
  },
  {
    _id: '65f210000000000000000002',
    riderId: '65f1a0000000000000000005',
    orderId: '65f1e0000000000000000091',
    customerId: '65f1a0000000000000000098',
    customerName: 'Sadia Noor',
    rating: 5,
    comment: 'Careful handling and smooth delivery!',
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },
];

function recalculateFoodRating(foodId) {
  const food = foods.find((item) => item._id === foodId);
  if (!food) return null;
  const itemReviews = reviews.filter((r) => r.foodId === foodId);
  food.ratingCount = itemReviews.length;
  if (itemReviews.length === 0) {
    food.ratingAvg = 0;
  } else {
    const sum = itemReviews.reduce((acc, r) => acc + r.rating, 0);
    food.ratingAvg = Number((sum / itemReviews.length).toFixed(1));
  }
  food.updatedAt = new Date().toISOString();
  return food;
}

function recalculateRiderRating(riderId) {
  const rider = users.find((u) => u._id === riderId && u.role === 'rider');
  if (!rider) return null;
  const items = riderReviews.filter((r) => r.riderId === riderId);
  rider.ratingCount = items.length;
  if (items.length === 0) {
    rider.ratingAvg = 0;
  } else {
    const sum = items.reduce((acc, r) => acc + r.rating, 0);
    rider.ratingAvg = Number((sum / items.length).toFixed(1));
  }
  rider.updatedAt = new Date().toISOString();
  return rider;
}

// Initialize food and rider ratings from seeded reviews
foods.forEach((food) => recalculateFoodRating(food._id));
users.filter((u) => u.role === 'rider').forEach((r) => recalculateRiderRating(r._id));

let orderSequence = 1002;
function nextOrderNumber() {
  const num = `HB-${orderSequence}`;
  orderSequence += 1;
  return num;
}

const reports = [];

const mockDb = {
  users,
  restaurants,
  foods,
  offers,
  orders,
  payments,
  reviews,
  riderReviews,
  reports,
  generateObjectId,
  nextOrderNumber,
  recalculateFoodRating,
  recalculateRiderRating,
};

module.exports = mockDb;
