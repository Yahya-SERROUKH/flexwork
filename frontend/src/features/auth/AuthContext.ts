import { createContext, useContext } from "react";

import type { AuthUser, RegisterPayload } from "./api";

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  completeLogin: (challenge: string, code: string) => Promise<AuthUser>;
  verifyTotp: (mfaToken: string, code: string) => Promise<AuthUser>;
  activateTotp: (mfaToken: string, code: string) => Promise<string[]>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth doit être utilisé à l'intérieur d'AuthProvider");
  }
  return context;
}
