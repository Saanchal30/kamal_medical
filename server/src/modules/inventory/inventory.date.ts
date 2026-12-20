const IST_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Returns the current business date in India Standard Time (Asia/Kolkata) as YYYY-MM-DD.
 */
export function getIndiaBusinessDateString(now: Date = new Date()): string {
  return IST_DATE_FORMATTER.format(now);
}

/**
 * Returns the inclusive end-of-day cutoff in IST for today's business date.
 * A batch must have expiryDate strictly greater than this timestamp to be sellable
 * (matching the legacy `expiry_date > todayISODate()` rule).
 */
export function getIndiaBusinessDayCutoff(now: Date = new Date()): Date {
  const todayIst = getIndiaBusinessDateString(now);
  return new Date(`${todayIst}T23:59:59.999+05:30`);
}

export function isBatchSellable(
  expiryDate: Date,
  now: Date = new Date()
): boolean {
  if (!(expiryDate instanceof Date) || Number.isNaN(expiryDate.getTime())) {
    return false;
  }
  return expiryDate.getTime() > getIndiaBusinessDayCutoff(now).getTime();
}
