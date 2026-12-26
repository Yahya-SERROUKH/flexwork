export type UserRole = "talent" | "client" | "admin";

export interface CurrentUser {
  id: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  display_name: string;
  zone: string | null;
}
