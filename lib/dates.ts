// Entry dates are plain calendar dates ("2026-12-13"). They are formatted in UTC so the
// server and the browser always print the same day, whatever the time zone.

function toUtcDate(date: string) {
  return new Date(`${date}T00:00:00Z`);
}

export function formatEntryDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(toUtcDate(date));
}

export function formatLongDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(toUtcDate(date));
}

export function monthKey(date: string) {
  return date.slice(0, 7);
}

export function formatMonth(date: string) {
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    toUtcDate(date),
  );
}

// Today's date in the browser's own time zone, as YYYY-MM-DD.
export function localToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = toUtcDate(value);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}
