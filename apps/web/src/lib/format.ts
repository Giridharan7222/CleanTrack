/**
 * Date and value formatting.
 *
 * All timestamps render in the viewer's local timezone with an explicit
 * day/month/year — never a locale-dependent numeric form like 08/09/2026, which
 * a UK and a US reader interpret as different dates. In a record intended for
 * regulatory review, that ambiguity is not acceptable.
 */

const DATE_TIME = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const DATE_ONLY = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

/** e.g. "26 Aug 2026, 10:00" */
export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return DATE_TIME.format(date).replace(",", ",");
}

/** e.g. "26 Aug 2026" */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return DATE_ONLY.format(date);
}

/**
 * A coarse "how long ago" for the Updated column, where the exact minute rarely
 * matters and a relative reading is faster to scan. The precise timestamp is
 * always available in the element's `title`.
 */
export function formatRelative(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";

  const seconds = Math.round((Date.now() - date.getTime()) / 1000);

  if (seconds < 60) return "Just now";
  if (seconds < 3600) {
    const minutes = Math.floor(seconds / 60);
    return `${minutes} min${minutes === 1 ? "" : "s"} ago`;
  }
  if (seconds < 86_400) {
    const hours = Math.floor(seconds / 3600);
    return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  }
  if (seconds < 604_800) {
    const days = Math.floor(seconds / 86_400);
    return `${days} day${days === 1 ? "" : "s"} ago`;
  }

  return formatDate(date);
}

/**
 * Convert an ISO timestamp into the value a `datetime-local` input expects
 * (`YYYY-MM-DDTHH:mm`, in local time and with no timezone suffix).
 */
export function toDateTimeLocal(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";

  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/** Turn a `datetime-local` value back into the ISO string the API expects. */
export function fromDateTimeLocal(value: string): string {
  // `new Date("2026-08-26T10:00")` is interpreted as local time, which is what
  // the operator meant when they typed it. toISOString then converts to UTC.
  return new Date(value).toISOString();
}
