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
