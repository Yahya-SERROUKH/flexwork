export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  page_size: number;
};

export type Skill = {
  id: string;
  name: string;
  category: string;
  description: string | null;
};

export type SkillInput = Omit<Skill, "id">;

export type Zone = {
  id: string;
  name: string;
  is_active: boolean;
};

export type SearchFilters = { search: string };

export type UserRole = "talent" | "client" | "admin";
export type AccountStatus = "actif" | "signale" | "suspendu";

export type Account = {
  id: string;
  name: string;
  role: UserRole;
  created_at: string;
  status: AccountStatus;
};

/** Une valeur vide signifie « pas de filtre ». */
export type AccountFilters = {
  search: string;
  role: UserRole | "";
  status: AccountStatus | "";
};

export type ReportStatus = "en_attente" | "traite" | "rejete";

export type Person = { id: string; name: string };

export type Report = {
  id: string;
  reporter: Person;
  reported_user: Person;
  reason: string;
  status: ReportStatus;
  admin_note: string | null;
  handled_by: Person | null;
  created_at: string;
  resolved_at: string | null;
};

export type ReportFilters = { status: ReportStatus | "" };

export type ReportDecision = {
  status: Exclude<ReportStatus, "en_attente">;
  admin_note: string;
};

export type BadgeStatus = "en_attente" | "valide" | "refuse";
export type BadgeDecision = Exclude<BadgeStatus, "en_attente">;

export type Badge = {
  id: string;
  user: Person;
  badge_type: string;
  proof_url: string | null;
  /** Vrai si un justificatif existe mais que l'API a bloqué son lien. */
  proof_blocked: boolean;
  status: BadgeStatus;
  requested_at: string;
  reviewed_by: Person | null;
  reviewed_at: string | null;
};

export type BadgeFilters = { status: BadgeStatus | "" };

export type WeekCount = {
  /** Lundi de la semaine, par exemple « 2026-12-21 ». */
  week_start: string;
  count: number;
};

export type Activity = {
  missions_this_month: number;
  /** En pourcentage. Null tant qu'aucune candidature n'a reçu de décision. */
  acceptance_rate: number | null;
  active_users_this_week: number;
  missions_by_week: WeekCount[];
  pending_badges: number;
  pending_badge_types: string[];
  reported_accounts: number;
};

export type Preferences = {
  notify_badges: boolean;
  notify_reports: boolean;
};

/** Compte de l'admin connecté. */
export type Profile = {
  first_name: string;
  last_name: string;
  email: string;
  preferences: Preferences;
};

export type ProfileInput = Pick<Profile, "first_name" | "last_name">;

/** Aperçu d'un e-mail, rempli par l'API avec des données fictives. */
export type EmailTemplate = {
  key: string;
  name: string;
  sender: string;
  recipient: string;
  subject: string;
  body: string;
  action: string;
  footer: string;
};
