export type CountdownMilestone =
  '7-day' | '3-day' | '1-day' | 'today' | 'custom';

export type CountdownCalculation =
  | {
      status: 'valid';
      daysLeft: number;
      milestone: CountdownMilestone;
      nextBirthdayIso: string;
    }
  | {
      status: 'invalid';
      reason: string;
    };

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

function toDayNumber(year: number, month1: number, day: number): number {
  return Math.floor(Date.UTC(year, month1 - 1, day) / 86_400_000);
}

function formatIsoDate(year: number, month1: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function classifyCountdownMilestone(
  daysLeft: number,
): CountdownMilestone {
  if (daysLeft === 0) return 'today';
  if (daysLeft === 1) return '1-day';
  if (daysLeft === 3) return '3-day';
  if (daysLeft === 7) return '7-day';
  return 'custom';
}

/**
 * Computes days until the next occurrence of a birthday date (YYYY-MM-DD)
 * using local calendar dates to avoid timezone off-by-one errors.
 * Leap-day birthdays (Feb 29) map to Feb 28 in non-leap years.
 */
export function calculateCountdownDays(
  birthDateIso: string,
  now: Date = new Date(),
): CountdownCalculation {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDateIso.trim());
  if (!match) {
    return { status: 'invalid', reason: 'Enter a valid date (YYYY-MM-DD).' };
  }

  const inputYear = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth(inputYear, month - 1)
  ) {
    return { status: 'invalid', reason: 'That calendar date does not exist.' };
  }

  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth() + 1;
  const todayDay = now.getDate();

  const resolveDayForYear = (year: number): number => {
    if (month === 2 && day === 29 && !isLeapYear(year)) {
      return 28;
    }
    return day;
  };

  let targetYear = todayYear;
  let targetDay = resolveDayForYear(targetYear);

  const todayNum = toDayNumber(todayYear, todayMonth, todayDay);
  let targetNum = toDayNumber(targetYear, month, targetDay);

  if (targetNum < todayNum) {
    targetYear += 1;
    targetDay = resolveDayForYear(targetYear);
    targetNum = toDayNumber(targetYear, month, targetDay);
  }

  const daysLeft = Math.max(0, targetNum - todayNum);

  return {
    status: 'valid',
    daysLeft,
    milestone: classifyCountdownMilestone(daysLeft),
    nextBirthdayIso: formatIsoDate(targetYear, month, targetDay),
  };
}

export function buildCountdownCopy(daysLeft: number): {
  headline: string;
  subtext: string;
} {
  if (daysLeft === 0) {
    return {
      headline: "It's Birthday Day! 🎉",
      subtext: 'Wishing you a magical celebration filled with joy.',
    };
  }
  if (daysLeft === 1) {
    return {
      headline: 'Only 1 day to go!',
      subtext: 'A special birthday surprise is almost here.',
    };
  }
  return {
    headline: `${daysLeft} days until the big day!`,
    subtext: 'Counting down to a magical birthday celebration.',
  };
}
