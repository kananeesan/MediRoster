export const DAY = 86400000;
export const HOUR = 3600000;
export const dayMs = (date: string) => Date.parse(date + "T00:00:00Z");
export const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const shiftDate = (date: string, offset: number) =>
  iso(dayMs(date) + offset * DAY);
export const weekday = (date: string) => new Date(dayMs(date)).getUTCDay();
export const today = () => {
  const d = new Date();
  return iso(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
};
export const validDate = (date: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(date) &&
  Number.isFinite(dayMs(date)) &&
  iso(dayMs(date)) === date;
export const label = (
  date: string,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(
    dayMs(date),
  );
export function dates(start: string, end: string) {
  if (
    !validDate(start) ||
    !validDate(end) ||
    end < start ||
    dayMs(end) - dayMs(start) >= 366 * DAY
  )
    throw Error("Choose a period of 1 to 366 days.");
  return Array.from({ length: (dayMs(end) - dayMs(start)) / DAY + 1 }, (_, i) =>
    shiftDate(start, i),
  );
}
export function interval(date: string, start: string, end: string) {
  const a = Date.parse(date + "T" + start + ":00Z");
  let b = Date.parse(date + "T" + end + ":00Z");
  if (b < a) b += DAY;
  return { a, b };
}
