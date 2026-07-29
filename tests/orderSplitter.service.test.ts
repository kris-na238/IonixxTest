import { InvalidPortfolioError, splitOrder } from '../src/services/orderSplitter.service';
import { config } from '../src/config';
import type { OrderRequest } from '../src/types';

describe('splitOrder', () => {
  it('splits amount by weight using the default fixed price when no price is provided', () => {
    const request: OrderRequest = {
      orderType: 'BUY',
      amount: 100,
      portfolio: [
        { symbol: 'AAPL', weight: 0.6 },
        { symbol: 'TSLA', weight: 0.4 },
      ],
    };

    const allocations = splitOrder(request);

    expect(allocations).toEqual([
      { symbol: 'AAPL', weight: 0.6, price: 100, priceSource: 'DEFAULT', amount: 60, quantity: 0.6 },
      { symbol: 'TSLA', weight: 0.4, price: 100, priceSource: 'DEFAULT', amount: 40, quantity: 0.4 },
    ]);
  });

  it('prefers a provided market price over the fixed default price', () => {
    const request: OrderRequest = {
      orderType: 'BUY',
      amount: 100,
      portfolio: [
        { symbol: 'AAPL', weight: 0.6, price: 50 },
        { symbol: 'TSLA', weight: 0.4 },
      ],
    };

    const allocations = splitOrder(request);

    expect(allocations[0]).toMatchObject({ price: 50, priceSource: 'PROVIDED', amount: 60, quantity: 1.2 });
    expect(allocations[1]).toMatchObject({ price: 100, priceSource: 'DEFAULT', amount: 40, quantity: 0.4 });
  });

  it('allocation amounts always sum exactly to the requested total, even with 3-way splits', () => {
    const request: OrderRequest = {
      orderType: 'BUY',
      amount: 100,
      portfolio: [
        { symbol: 'AAPL', weight: 1 / 3 },
        { symbol: 'TSLA', weight: 1 / 3 },
        { symbol: 'MSFT', weight: 1 / 3 },
      ],
    };

    const allocations = splitOrder(request);
    const total = allocations.reduce((sum, a) => sum + a.amount, 0);

    expect(total).toBeCloseTo(100, 8);
    expect(allocations.map((a) => a.amount)).toEqual([33.33, 33.33, 33.34]);
  });

  it('truncates share quantity to the configured decimal places instead of rounding up', () => {
    // $10 at $3/share = 3.3333... shares; with 3 decimal places this must truncate to 3.333,
    // not round to 3.334 (which would represent spending more than the $10 allocated).
    const request: OrderRequest = {
      orderType: 'BUY',
      amount: 10,
      portfolio: [{ symbol: 'AAPL', weight: 1, price: 3 }],
    };

    const [allocation] = splitOrder(request);

    expect(config.quantityDecimalPlaces).toBe(3);
    expect(allocation.quantity).toBe(3.333);
  });

  it('supports a single-stock 100% portfolio', () => {
    const request: OrderRequest = {
      orderType: 'SELL',
      amount: 500,
      portfolio: [{ symbol: 'AAPL', weight: 1 }],
    };

    const [allocation] = splitOrder(request);

    expect(allocation).toMatchObject({ amount: 500, quantity: 5 });
  });

  it('throws InvalidPortfolioError when weights do not sum to 1', () => {
    const request: OrderRequest = {
      orderType: 'BUY',
      amount: 100,
      portfolio: [
        { symbol: 'AAPL', weight: 0.5 },
        { symbol: 'TSLA', weight: 0.4 },
      ],
    };

    expect(() => splitOrder(request)).toThrow(InvalidPortfolioError);
  });
});
