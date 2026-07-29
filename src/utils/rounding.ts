import { Decimal } from 'decimal.js';

/** Currency amounts always round to the nearest cent using standard "round half up" rules. */
export function roundMoney(value: Decimal): Decimal {
  return value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

/**
 * Share quantities round DOWN (truncate) to the configured precision. Rounding up or to
 * nearest could imply a quantity whose cost exceeds the dollar amount allocated to it,
 * which would mean placing an order the caller didn't ask to fund.
 */
export function roundQuantity(value: Decimal, decimalPlaces: number): Decimal {
  return value.toDecimalPlaces(decimalPlaces, Decimal.ROUND_DOWN);
}
