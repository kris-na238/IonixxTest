import 'dotenv/config';

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed)) {
    throw new Error(`Invalid integer for env var ${name}: "${raw}"`);
  }
  return parsed;
}

function envFloat(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number.parseFloat(raw);
  if (Number.isNaN(parsed)) {
    throw new Error(`Invalid number for env var ${name}: "${raw}"`);
  }
  return parsed;
}

export const config = {
  port: envInt('PORT', 3000),

  /** Number of decimal places allowed for share quantities. Configurable per requirements. */
  quantityDecimalPlaces: envInt('QUANTITY_DECIMAL_PLACES', 3),

  /** Fallback price used when a portfolio item doesn't supply its own market price. */
  defaultStockPrice: envFloat('DEFAULT_STOCK_PRICE', 100),

  market: {
    timezone: process.env.MARKET_TIMEZONE ?? 'America/New_York',
    openHour: envInt('MARKET_OPEN_HOUR', 9),
    openMinute: envInt('MARKET_OPEN_MINUTE', 30),
    closeHour: envInt('MARKET_CLOSE_HOUR', 16),
    closeMinute: envInt('MARKET_CLOSE_MINUTE', 0),
  },
} as const;
