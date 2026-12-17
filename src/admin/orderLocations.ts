import type { Point } from '../api/maps';
import { isDelivered, type Order } from '../models/OrderModel';

export function orderPoint(order: Order): Point | null {
  const { latitude: lat, longitude: lng } = order;
  if (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

export function needsDelivery(order: Order): boolean {
  return !isDelivered(order) && !['cancelled', 'canceled'].includes(order.orderStatus.toLowerCase());
}

export function orderMapUrl(order: Order): string {
  const point = orderPoint(order);
  const query = point ? `${point.lat},${point.lng}` : order.address.trim();
  return query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : '';
}

export interface DeliveryStop {
  point: Point;
  orders: Order[];
}

// Group orders placed at the same coordinate so they share a single stop.
export function collectStops(orders: Order[]): DeliveryStop[] {
  const stops = new Map<string, DeliveryStop>();
  for (const order of orders) {
    const point = orderPoint(order);
    if (!point) continue;
    const key = `${point.lat.toFixed(6)},${point.lng.toFixed(6)}`;
    const stop = stops.get(key);
    if (stop) stop.orders.push(order);
    else stops.set(key, { point, orders: [order] });
  }

  const remaining = [...stops.values()];
  const ordered: DeliveryStop[] = [];
  if (remaining.length) ordered.push(remaining.shift()!);
  while (remaining.length) {
    const from = ordered[ordered.length - 1].point;
    const distance = (to: Point) => (from.lat - to.lat) ** 2
      + ((from.lng - to.lng) * Math.cos(from.lat * Math.PI / 180)) ** 2;
    const nearest = remaining.reduce((best, stop, i) =>
      distance(stop.point) < distance(remaining[best].point) ? i : best, 0);
    ordered.push(...remaining.splice(nearest, 1));
  }
  return ordered;
}
