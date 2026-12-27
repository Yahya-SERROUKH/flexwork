import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { setUnauthorizedHandler } from "../../api/client";
import { AuthContext as DashboardAuthContext } from "../../hooks/useAuth";
import type { AuthState } from "../../hooks/useAuth";
import { AuthContext } from "./AuthContext";
import {
  activateTotp as activateTotpRequest,
  fetchMe,
  logout as logoutRequest,
  register as registerRequest,
  verifyLogin,
  verifyTotp as verifyTotpRequest,
} from "./api";
import type { AuthUser, RegisterPayload } from "./api";
import type { CurrentUser } from "./types";

function dashboardUser(user: AuthUser): CurrentUser {
  return {
    id: user.id,
    first_name: user.first_name,
    last_name: user.last_name,
    role: user.role,
    display_name: user.display_name || `${user.first_name} ${user.last_name}`,
    zone: user.zone ?? null,
  };
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    fetchMe().then(setUser, () => setUser(null)).finally(() => setLoading(false));
    return () => setUnauthorizedHandler(() => {});
  }, []);

  const completeLogin = useCallback(async (challenge: string, code: string) => {
    const result = (await verifyLogin(challenge, code)).user;
    setUser(result);
    return result;
  }, []);
  const verifyTotp = useCallback(async (token: string, code: string) => {
    const result = (await verifyTotpRequest(token, code)).user;
    setUser(result);
    return result;
  }, []);
  const activateTotp = useCallback(async (token: string, code: string) => {
    const result = await activateTotpRequest(token, code);
    setUser(result.user);
    return result.backup_codes;
  }, []);
  const register = useCallback(async (payload: RegisterPayload) => (await registerRequest(payload)).user, []);
  const logout = useCallback(async () => {
    await logoutRequest();
    setUser(null);
  }, []);
  const login = useCallback(async (_email: string, _password: string): Promise<CurrentUser> => {
    throw new Error("Utilisez le parcours de connexion avec code de vérification.");
  }, []);

  const dashboardAuth = useMemo<AuthState>(() => ({
    user: loading ? undefined : user ? dashboardUser(user) : null,
    login,
    logout,
  }), [loading, user, login, logout]);
  return (
    <DashboardAuthContext.Provider value={dashboardAuth}>
      <AuthContext.Provider value={{ user, loading, completeLogin, verifyTotp, activateTotp, register, logout }}>
        {children}
      </AuthContext.Provider>
    </DashboardAuthContext.Provider>
  );
}

export { AuthProvider };
