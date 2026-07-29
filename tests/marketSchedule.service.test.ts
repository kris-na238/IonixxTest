import { DateTime } from 'luxon';
import { getExecutionTime, isMarketOpenAt } from '../src/services/marketSchedule.service';
import { config } from '../src/config';

function nyTime(iso: string): Date {
  return DateTime.fromISO(iso, { zone: config.market.timezone }).toJSDate();
}

function toNy(date: Date) {
  return DateTime.fromJSDate(date, { zone: config.market.timezone });
}

describe('market schedule', () => {
  it('treats a weekday during session hours as open', () => {
    // Wednesday 2026-07-29, 10:00 ET — within the 9:30-16:00 session.
    const wednesdayMorning = DateTime.fromISO('2026-07-29T10:00:00', { zone: config.market.timezone });
    expect(isMarketOpenAt(wednesdayMorning)).toBe(true);
  });

  it('executes immediately when called during market hours', () => {
    const now = nyTime('2026-07-29T10:00:00');
    const executeAt = getExecutionTime(now);
    expect(executeAt.getTime()).toBe(now.getTime());
  });

  it('schedules for later the same day when called before the open', () => {
    const now = nyTime('2026-07-29T07:00:00'); // Wednesday, pre-market
    const executeAt = toNy(getExecutionTime(now));
    expect(executeAt.toISODate()).toBe('2026-07-29');
    expect(executeAt.hour).toBe(9);
    expect(executeAt.minute).toBe(30);
  });

  it('schedules for the next weekday when called after the close', () => {
    const now = nyTime('2026-07-29T18:00:00'); // Wednesday, after close
    const executeAt = toNy(getExecutionTime(now));
    expect(executeAt.toISODate()).toBe('2026-07-30'); // Thursday
    expect(executeAt.hour).toBe(9);
    expect(executeAt.minute).toBe(30);
  });

  it('rolls a Friday after-close order over to the following Monday', () => {
    const now = nyTime('2026-07-31T18:00:00'); // Friday, after close
    const executeAt = toNy(getExecutionTime(now));
    expect(executeAt.toISODate()).toBe('2026-08-03'); // Monday
    expect(executeAt.weekday).toBe(1);
  });

  it('rolls a Saturday order over to the following Monday', () => {
    const now = nyTime('2026-08-01T12:00:00'); // Saturday
    const executeAt = toNy(getExecutionTime(now));
    expect(executeAt.toISODate()).toBe('2026-08-03'); // Monday
  });

  it('rolls a Sunday order over to the following Monday', () => {
    const now = nyTime('2026-08-02T12:00:00'); // Sunday
    const executeAt = toNy(getExecutionTime(now));
    expect(executeAt.toISODate()).toBe('2026-08-03'); // Monday
  });
});
