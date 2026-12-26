import { createContext, use } from "react";
import type { CurrentUser } from "../features/auth/types";

export interface AuthState {
  /** undefined : session en cours de vérification ; null : non connecté. */
  user: CurrentUser | null | undefined;
  login: (email: string, password: string) => Promise<CurrentUser>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const auth = use(AuthContext);
  if (!auth) throw new Error("useAuth doit être utilisé dans AuthProvider");
  return auth;
}
