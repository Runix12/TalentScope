/**
 * ISO-8601 week keys in a given time zone (Europe/Brussels by default), so a
 * Monday-morning run in Belgium always belongs to that Monday's week, whatever
 * the server's own time zone is.
 */
export const AUTOMATION_TIME_ZONE = "Europe/Brussels";

function localDate(date: Date, timeZone: string): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

/** "2026-W52" for the ISO week that `date` falls in, in `timeZone`. */
export function isoWeekKey(date: Date, timeZone: string = AUTOMATION_TIME_ZONE): string {
  const { year, month, day } = localDate(date, timeZone);
  // Work on a UTC date that carries the local calendar day.
  const d = new Date(Date.UTC(year, month - 1, day));
  const weekday = d.getUTCDay() || 7; // Monday = 1 … Sunday = 7
  d.setUTCDate(d.getUTCDate() + 4 - weekday); // Thursday of this week decides the year
  const weekYear = d.getUTCFullYear();
  const firstDay = new Date(Date.UTC(weekYear, 0, 1));
  const week = Math.ceil(((d.getTime() - firstDay.getTime()) / 86_400_000 + 1) / 7);
  return `${weekYear}-W${String(week).padStart(2, "0")}`;
}

export function weeklyRunKey(date: Date, timeZone: string = AUTOMATION_TIME_ZONE): string {
  return `weekly:${isoWeekKey(date, timeZone)}`;
}

export function manualRunKey(id: string): string {
  return `manual:${id}`;
}
