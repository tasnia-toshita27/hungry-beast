'use client';

import { useEffect, useRef } from 'react';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

/**
 * Subscribes to the backend Server-Sent Events stream for real-time stock,
 * menu, and order updates.
 */
export function useRealtimeEvents(handlers = {}) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
      return undefined;
    }

    const source = new EventSource(`${API_BASE_URL}/events/stream`);

    function listen(eventName, handlerKey) {
      source.addEventListener(eventName, (event) => {
        const fn = handlersRef.current[handlerKey];
        if (!fn) return;
        try {
          const parsed = JSON.parse(event.data);
          fn(parsed.payload, parsed);
        } catch {
          // ignore malformed frames
        }
      });
    }

    listen('stock_updated', 'onStockUpdate');
    listen('food_created', 'onFoodCreated');
    listen('food_deleted', 'onFoodDeleted');
    listen('order_created', 'onOrderCreated');
    listen('order_updated', 'onOrderUpdated');
    listen('rider_updated', 'onRiderUpdated');
    listen('offers_updated', 'onOffersUpdated');
    listen('report_created', 'onReportCreated');
    listen('report_updated', 'onReportUpdated');

    return () => {
      source.close();
    };
  }, []);
}
