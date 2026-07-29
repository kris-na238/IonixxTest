import type { Order, OrderHistoryFilter } from '../types';

/**
 * Pure in-memory order store. Intentionally has no persistence layer per the POC's
 * requirement that data must not survive an application restart.
 */
class OrderStore {
  private readonly orders = new Map<string, Order>();

  create(order: Order): Order {
    this.orders.set(order.id, order);
    return order;
  }

  getById(id: string): Order | undefined {
    return this.orders.get(id);
  }

  list(filter: OrderHistoryFilter = {}): Order[] {
    const fromTime = filter.from ? Date.parse(filter.from) : undefined;
    const toTime = filter.to ? Date.parse(filter.to) : undefined;

    return Array.from(this.orders.values())
      .filter((order) => (filter.orderType ? order.orderType === filter.orderType : true))
      .filter((order) =>
        filter.symbol
          ? order.allocations.some((a) => a.symbol.toUpperCase() === filter.symbol?.toUpperCase())
          : true,
      )
      .filter((order) => (fromTime !== undefined ? Date.parse(order.createdAt) >= fromTime : true))
      .filter((order) => (toTime !== undefined ? Date.parse(order.createdAt) <= toTime : true))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  /** Test-only helper to reset state between test cases. */
  clear(): void {
    this.orders.clear();
  }
}

export const orderStore = new OrderStore();
