/** Les missions sont datées dans le fuseau de la plateforme, quel que soit celui du navigateur. */
const TIME_ZONE = "Africa/Casablanca";

export const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"] as const;

const isoFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Date du jour plus `days`, au format AAAA-MM-JJ. */
export function isoDateFromToday(days: number, now = new Date()): string {
  const date = parseIsoDate(isoFormat.format(now));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function parseIsoDate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00Z`);
}

export function isIsoDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = parseIsoDate(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function isTime(value: string | null): value is string {
  return value !== null && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function formatDay(isoDate: string, options: Intl.DateTimeFormatOptions): string {
  return parseIsoDate(isoDate).toLocaleDateString("fr-FR", { ...options, timeZone: "UTC" });
}

/** « samedi 23 janvier » */
export function formatLongDate(isoDate: string): string {
  return formatDay(isoDate, { weekday: "long", day: "numeric", month: "long" });
}

/** « samedi » */
export function formatWeekday(isoDate: string): string {
  return formatDay(isoDate, { weekday: "long" });
}

/** { day: "23", month: "janv." } */
export function splitDate(isoDate: string): { day: string; month: string } {
  return {
    day: formatDay(isoDate, { day: "numeric" }),
    month: formatDay(isoDate, { month: "short" }),
  };
}

/** Minutes depuis minuit : « 10:30 » → 630. */
export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/** « 10:00:00 » → « 10h », « 18:30 » → « 18h30 » */
export function formatTime(time: string): string {
  const [hours, minutes] = time.split(":");
  return `${Number(hours)}h${minutes === "00" ? "" : minutes}`;
}

export function formatTimeRange(start: string, end: string): string {
  return `${formatTime(start)} à ${formatTime(end)}`;
}

export function hoursBetween(start: string, end: string): number {
  return (toMinutes(end) - toMinutes(start)) / 60;
}

/** 4 → « 4 h », 1.5 → « 1 h 30 » */
export function formatDuration(hours: number): string {
  const total = Math.round(hours * 60);
  const minutes = total % 60;
  return `${Math.floor(total / 60)} h${minutes ? ` ${String(minutes).padStart(2, "0")}` : ""}`;
}

/** Heure d'un instant : « 9h02 » */
export function formatInstantTime(instant: string): string {
  return formatTime(
    new Date(instant).toLocaleTimeString("en-GB", {
      timeZone: TIME_ZONE,
      hour: "2-digit",
      minute: "2-digit",
    }),
  );
}

/** Jour d'un instant : « 19 janvier 2027 » */
export function formatInstantDate(instant: string): string {
  return new Date(instant).toLocaleDateString("fr-FR", { timeZone: TIME_ZONE, dateStyle: "long" });
}
