import type { AccountStatus, BadgeStatus, ReportStatus, UserRole } from "./types";

export const ROLE_LABELS: Record<UserRole, string> = {
  talent: "Talent",
  client: "Client",
  admin: "Administrateur",
};

export const ACCOUNT_STATUS_LABELS: Record<AccountStatus, string> = {
  actif: "Actif",
  signale: "Signalé",
  suspendu: "Suspendu",
};

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  en_attente: "En attente",
  traite: "Traité",
  rejete: "Rejeté",
};

export const BADGE_STATUS_LABELS: Record<BadgeStatus, string> = {
  en_attente: "En attente",
  valide: "Validé",
  refuse: "Refusé",
};

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short" });

export const formatDate = (date: string) => dateFormat.format(new Date(date));

// Un jour sans heure est lu en UTC : il est affiché en UTC pour ne pas changer de date.
const shortDayFormat = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** « 2026-12-21 » devient « 21 déc. ». */
export const formatShortDay = (day: string) => shortDayFormat.format(new Date(day));

const numberFormat = new Intl.NumberFormat("fr-FR");

export const formatNumber = (value: number) => numberFormat.format(value);

/** « 0 mission », « 1 mission », « 2 missions ». */
export const countLabel = (count: number, singular: string, plural: string) =>
  `${formatNumber(count)} ${count > 1 ? plural : singular}`;
