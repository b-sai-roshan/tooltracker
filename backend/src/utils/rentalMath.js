export class HttpError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function isValidDateStr(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function todayDateStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffDaysUTC(startDateStr, endDateStr) {
  const [sy, sm, sd] = startDateStr.split('-').map(Number);
  const [ey, em, ed] = endDateStr.split('-').map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  return Math.round((endMs - startMs) / 86400000);
}

/**
 * Computes billable rental days. Same-day rental counts as 1 day.
 */
export function calculateRentalDays(borrowDateStr, expectedReturnDateStr) {
  if (!isValidDateStr(borrowDateStr) || !isValidDateStr(expectedReturnDateStr)) {
    throw new HttpError(400, 'Invalid borrow date or expected return date format (expected YYYY-MM-DD).');
  }
  const diff = diffDaysUTC(borrowDateStr, expectedReturnDateStr);
  if (diff < 0) {
    throw new HttpError(400, 'Expected return date cannot be earlier than borrowing date.');
  }
  return Math.max(1, diff);
}

export function roundMoney(val) {
  return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
}

export function calculateLineTotal(dailyRate, quantity, rentalDays) {
  return roundMoney(Number(dailyRate) * Number(quantity) * Number(rentalDays));
}

export function calculateReturnMetrics({
  expectedReturnDate,
  actualReturnDate,
  dailyRateAtBooking,
  quantity,
  settings,
}) {
  if (!isValidDateStr(actualReturnDate)) {
    throw new HttpError(400, 'Invalid actual return date format (expected YYYY-MM-DD).');
  }
  const daysDifference = diffDaysUTC(expectedReturnDate, actualReturnDate);
  let returnTiming = 'ON_TIME';
  if (daysDifference < 0) returnTiming = 'EARLY';
  if (daysDifference > 0) returnTiming = 'OVERDUE';

  let lateFeeCharged = 0;
  if (daysDifference > 0 && settings?.late_fee_enabled && Number(settings.late_fee_rate) > 0) {
    const rate = Number(settings.late_fee_rate);
    if (settings.late_fee_mode === 'PERCENT_OF_DAILY_RATE') {
      lateFeeCharged = roundMoney(daysDifference * Number(quantity) * Number(dailyRateAtBooking) * (rate / 100));
    } else {
      lateFeeCharged = roundMoney(daysDifference * Number(quantity) * rate);
    }
  }

  return {
    daysDifference,
    returnTiming,
    lateFeeCharged,
  };
}
