'use client';

import { createContext, useContext, useEffect, useState } from 'react';

const CART_STORAGE_KEY = 'hungrybeast_cart';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setItems(parsed);
        }
      }
    } catch {
      // ignore corrupted cart storage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items, hydrated]);

  function addItem(food, quantity = 1) {
    const qty = Math.max(1, Number(quantity) || 1);
    setItems((prev) => {
      const existing = prev.find((item) => item.foodId === food._id);
      if (existing) {
        return prev.map((item) =>
          item.foodId === food._id ? { ...item, quantity: item.quantity + qty } : item
        );
      }
      return [
        ...prev,
        {
          foodId: food._id,
          name: food.name,
          restaurantName: food.restaurantName,
          price: food.price,
          image: food.image,
          quantity: qty,
        },
      ];
    });
  }

  function updateQuantity(foodId, quantity) {
    const qty = Number(quantity);
    if (qty <= 0) {
      removeItem(foodId);
      return;
    }
    setItems((prev) =>
      prev.map((item) => (item.foodId === foodId ? { ...item, quantity: qty } : item))
    );
  }

  function removeItem(foodId) {
    setItems((prev) => prev.filter((item) => item.foodId !== foodId));
  }

  function clearCart() {
    setItems([]);
  }

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        hydrated,
        itemCount,
        subtotal,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
