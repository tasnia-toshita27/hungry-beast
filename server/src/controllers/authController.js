const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const userRepository = require('../repositories/userRepository');
const foodRepository = require('../repositories/foodRepository');
const realtimeService = require('../services/realtimeService');

const SELF_REGISTER_ROLES = ['customer', 'rider', 'restaurant_owner'];

function signToken(user) {
  return jwt.sign(
    {
      sub: user._id,
      role: user.role,
      email: user.email,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

async function register(req, res, next) {
  try {
    const {
      name,
      email,
      password,
      role = 'customer',
      phone = '',
      // Customer optional fields
      defaultAddress = '',
      city = 'Dhaka',
      // Rider fields
      zone = '',
      vehicleType = '',
      vehicleNumber = '',
      // Restaurant owner fields
      restaurantName = '',
      cuisine = '',
      restaurantAddress = '',
      lat,
      lng,
    } = req.body || {};

    if (!SELF_REGISTER_ROLES.includes(role)) {
      return res.status(400).json({
        message: 'Invalid account role. Choose Customer, Rider, or Restaurant Owner.',
      });
    }

    if (!name || !String(name).trim() || !email || !String(email).trim() || !password) {
      return res.status(400).json({ message: 'Full name, email, and password are required.' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    }

    if (role === 'rider') {
      if (!String(phone).trim()) {
        return res.status(400).json({ message: 'Phone number is required for rider accounts.' });
      }
      if (!String(zone).trim() || !String(vehicleType).trim()) {
        return res.status(400).json({
          message: 'Delivery zone and vehicle type are required for rider accounts.',
        });
      }
    }

    if (role === 'restaurant_owner') {
      if (!String(phone).trim()) {
        return res.status(400).json({
          message: 'Contact phone number is required for restaurant owner accounts.',
        });
      }
      if (!String(restaurantName).trim() || !String(restaurantAddress).trim()) {
        return res.status(400).json({
          message: 'Restaurant name and address are required for restaurant owner accounts.',
        });
      }
    }

    const existing = await userRepository.findByEmail(email);
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = await userRepository.create({
      name,
      email,
      passwordHash,
      role,
      phone,
      defaultAddress,
      city,
      zone,
      vehicleType,
      vehicleNumber,
      isAvailable: true,
    });

    let restaurant = null;
    if (role === 'restaurant_owner') {
      restaurant = await foodRepository.createRestaurant({
        name: restaurantName,
        cuisine: cuisine || 'Multi-Cuisine',
        address: restaurantAddress,
        ownerId: user._id,
        lat: Number.isFinite(Number(lat)) ? Number(lat) : 23.7937,
        lng: Number.isFinite(Number(lng)) ? Number(lng) : 90.4066,
      });
    }

    if (role === 'rider') {
      realtimeService.broadcast('rider_updated', { rider: user });
    }

    const token = signToken(user);
    return res.status(201).json({ token, user, restaurant });
  } catch (error) {
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const userDoc = await userRepository.findByEmail(email);
    if (!userDoc) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(String(password), userDoc.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (userDoc.isBlocked) {
      return res.status(403).json({
        message: `Your account has been suspended by the administrator.${
          userDoc.blockedReason ? ` Reason: ${userDoc.blockedReason}` : ''
        }`,
      });
    }

    const user = userRepository.sanitizeUser(userDoc);
    const token = signToken(user);
    return res.json({ token, user });
  } catch (error) {
    return next(error);
  }
}

async function getMe(req, res, next) {
  try {
    let restaurants = [];
    if (req.user.role === 'restaurant_owner') {
      restaurants = await foodRepository.findRestaurantsByOwner(req.user._id);
    }
    return res.json({ user: req.user, restaurants });
  } catch (error) {
    return next(error);
  }
}

async function updateProfile(req, res, next) {
  try {
    const {
      name,
      phone,
      defaultAddress,
      city,
      zone,
      vehicleType,
      vehicleNumber,
      isAvailable,
      currentPassword,
      newPassword,
      restaurant,
    } = req.body || {};

    const updates = {};
    if (name !== undefined) {
      if (!String(name).trim()) {
        return res.status(400).json({ message: 'Full name cannot be empty.' });
      }
      updates.name = name;
    }
    if (phone !== undefined) updates.phone = phone;

    if (req.user.role === 'customer' || req.user.role === 'admin') {
      if (defaultAddress !== undefined) updates.defaultAddress = defaultAddress;
      if (city !== undefined) updates.city = city;
    }

    if (req.user.role === 'rider') {
      if (zone !== undefined) updates.zone = zone;
      if (vehicleType !== undefined) updates.vehicleType = vehicleType;
      if (vehicleNumber !== undefined) updates.vehicleNumber = vehicleNumber;
      if (isAvailable !== undefined) updates.isAvailable = Boolean(isAvailable);
    }

    if (newPassword) {
      if (String(newPassword).length < 6) {
        return res.status(400).json({ message: 'New password must be at least 6 characters long.' });
      }
      if (!currentPassword) {
        return res.status(400).json({ message: 'Please enter your current password to change it.' });
      }
      const rawUser = await userRepository.findRawById(req.user._id);
      const validCurrent = await bcrypt.compare(String(currentPassword), rawUser.passwordHash);
      if (!validCurrent) {
        return res.status(401).json({ message: 'Current password is incorrect.' });
      }
      updates.passwordHash = await bcrypt.hash(String(newPassword), 10);
    }

    const updatedUser = await userRepository.updateProfile(req.user._id, updates);

    let updatedRestaurants = [];
    if (req.user.role === 'restaurant_owner') {
      const ownerRestaurants = await foodRepository.findRestaurantsByOwner(req.user._id);
      if (restaurant && restaurant._id) {
        const ownsIt = ownerRestaurants.some((r) => r._id === restaurant._id);
        if (ownsIt) {
          await foodRepository.updateRestaurant(restaurant._id, {
            name: restaurant.name,
            cuisine: restaurant.cuisine,
            address: restaurant.address,
            lat: restaurant.lat,
            lng: restaurant.lng,
          });
        }
      }
      updatedRestaurants = await foodRepository.findRestaurantsByOwner(req.user._id);
    }

    if (updatedUser.role === 'rider') {
      realtimeService.broadcast('rider_updated', { rider: updatedUser });
    }

    return res.json({
      user: updatedUser,
      restaurants: updatedRestaurants,
      message: 'Profile updated successfully.',
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { register, login, getMe, updateProfile };
