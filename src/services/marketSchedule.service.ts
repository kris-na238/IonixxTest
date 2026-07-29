import { DateTime } from 'luxon';
import { config } from '../config';

/**
 * Determines when an order should execute: immediately if the market is currently open
 * (Mon-Fri, within the configured session hours in the exchange's local timezone), or at
 * the next market open otherwise.
 */
export function getExecutionTime(now: Date = new Date()): Date {
  const nowLocal = DateTime.fromJSDate(now, { zone: config.market.timezone });

  if (isMarketOpenAt(nowLocal)) {
    return nowLocal.toJSDate();
  }

  return nextMarketOpen(nowLocal).toJSDate();
}

export function isMarketOpenAt(dt: DateTime): boolean {
  if (!isWeekday(dt)) return false;
  return dt >= sessionOpen(dt) && dt < sessionClose(dt);
}

function isWeekday(dt: DateTime): boolean {
  return dt.weekday >= 1 && dt.weekday <= 5; // Luxon: 1 = Monday ... 7 = Sunday
}

function sessionOpen(dt: DateTime): DateTime {
  return dt.set({
    hour: config.market.openHour,
    minute: config.market.openMinute,
    second: 0,
    millisecond: 0,
  });
}

function sessionClose(dt: DateTime): DateTime {
  return dt.set({
    hour: config.market.closeHour,
    minute: config.market.closeMinute,
    second: 0,
    millisecond: 0,
  });
}

function nextMarketOpen(dt: DateTime): DateTime {
  if (isWeekday(dt) && dt < sessionOpen(dt)) {
    return sessionOpen(dt);
  }

  let candidate = dt.plus({ days: 1 }).startOf('day');
  while (!isWeekday(candidate)) {
    candidate = candidate.plus({ days: 1 });
  }
  return sessionOpen(candidate);
}
