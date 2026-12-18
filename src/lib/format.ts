const TIME_ZONE = "Europe/Brussels";

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: TIME_ZONE,
});

const shortDateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: TIME_ZONE,
});

const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});

/** Parses YYYY-MM-DD as midday UTC so the Brussels calendar date never shifts. */
function toDate(value: string): Date {
  return value.length === 10 ? new Date(`${value}T12:00:00Z`) : new Date(value);
}

export const formatDate = (value: string) => dateFormatter.format(toDate(value));
export const formatShortDate = (value: string) => shortDateFormatter.format(toDate(value));
export const formatDateTime = (value: string) => dateTimeFormatter.format(toDate(value));
