import { Decimal } from 'decimal.js';
import { config } from '../config';
import { roundMoney, roundQuantity } from '../utils/rounding';
import { BadRequestError } from '../utils/errors';
import type { Allocation, OrderRequest } from '../types';

/**
 * Thrown when a portfolio's weights don't sum to 1. In practice the API layer rejects this
 * earlier via the request schema; this is a defensive check for callers that invoke the
 * service directly (e.g. other internal code, tests).
 */
export class InvalidPortfolioError extends BadRequestError {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidPortfolioError';
  }
}

const WEIGHT_SUM_TOLERANCE = 1e-6;

/**
 * Splits a total order amount across a model portfolio's weighted stocks.
 *
 * The last allocation absorbs whatever cent-level remainder is left over from rounding
 * the earlier allocations, so the sum of `amount` across all allocations always equals
 * the input `amount` exactly (up to the portfolio's own weight-sum tolerance).
 */
export function splitOrder(request: OrderRequest): Allocation[] {
  const { amount, portfolio } = request;

  const weightSum = portfolio.reduce((sum, item) => sum + item.weight, 0);
  if (Math.abs(weightSum - 1) > WEIGHT_SUM_TOLERANCE) {
    throw new InvalidPortfolioError(
      `Portfolio weights must sum to 1 (100%); received ${weightSum}`,
    );
  }

  const totalAmount = new Decimal(amount);
  let allocatedSoFar = new Decimal(0);

  return portfolio.map((item, index) => {
    const isLast = index === portfolio.length - 1;

    const priceProvided = item.price !== undefined;
    const price = priceProvided ? new Decimal(item.price as number) : new Decimal(config.defaultStockPrice);
    const priceSource: Allocation['priceSource'] = priceProvided ? 'PROVIDED' : 'DEFAULT';

    const dollarAmount = isLast
      ? roundMoney(totalAmount.minus(allocatedSoFar))
      : roundMoney(totalAmount.times(item.weight));
    allocatedSoFar = allocatedSoFar.plus(dollarAmount);

    const quantity = roundQuantity(dollarAmount.dividedBy(price), config.quantityDecimalPlaces);

    return {
      symbol: item.symbol,
      weight: item.weight,
      price: price.toNumber(),
      priceSource,
      amount: dollarAmount.toNumber(),
      quantity: quantity.toNumber(),
    };
  });
}
