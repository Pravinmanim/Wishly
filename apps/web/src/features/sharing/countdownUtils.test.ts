import { describe, expect, it } from 'vitest';
import {
  buildCountdownCopy,
  calculateCountdownDays,
} from './countdownUtils.ts';

describe('countdownUtils', () => {
  it('computes 7-day, 3-day, 1-day, and today milestones accurately', () => {
    const ref = new Date(2026, 4, 10, 23, 45, 0); // May 10, 2026 23:45 local

    expect(calculateCountdownDays('1999-05-17', ref)).toEqual({
      status: 'valid',
      daysLeft: 7,
      milestone: '7-day',
      nextBirthdayIso: '2026-05-17',
    });

    expect(calculateCountdownDays('1999-05-13', ref)).toEqual({
      status: 'valid',
      daysLeft: 3,
      milestone: '3-day',
      nextBirthdayIso: '2026-05-13',
    });

    expect(calculateCountdownDays('1999-05-11', ref)).toEqual({
      status: 'valid',
      daysLeft: 1,
      milestone: '1-day',
      nextBirthdayIso: '2026-05-11',
    });

    expect(calculateCountdownDays('1999-05-10', ref)).toEqual({
      status: 'valid',
      daysLeft: 0,
      milestone: 'today',
      nextBirthdayIso: '2026-05-10',
    });
  });

  it('rolls past birthdays in the current year to next year', () => {
    const ref = new Date(2026, 4, 10, 8, 0, 0); // May 10, 2026
    expect(calculateCountdownDays('1998-05-09', ref)).toEqual({
      status: 'valid',
      daysLeft: 364,
      milestone: 'custom',
      nextBirthdayIso: '2027-05-09',
    });
  });

  it('handles leap-year Feb 29 birthdays safely in non-leap years', () => {
    const ref = new Date(2026, 1, 25, 10, 0, 0); // Feb 25, 2026 (non-leap)
    expect(calculateCountdownDays('2000-02-29', ref)).toEqual({
      status: 'valid',
      daysLeft: 3,
      milestone: '3-day',
      nextBirthdayIso: '2026-02-28',
    });
  });

  it('rejects malformed or non-existent calendar dates', () => {
    expect(calculateCountdownDays('2026-02-30').status).toBe('invalid');
    expect(calculateCountdownDays('not-a-date').status).toBe('invalid');
  });

  it('builds friendly milestone copy', () => {
    expect(buildCountdownCopy(0).headline).toMatch(/Birthday Day/i);
    expect(buildCountdownCopy(1).headline).toMatch(/1 day to go/i);
    expect(buildCountdownCopy(7).headline).toMatch(/7 days/i);
  });
});
