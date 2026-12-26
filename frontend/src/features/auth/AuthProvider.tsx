import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { setUnauthorizedHandler } from "../../api/client";
import { AuthContext } from "../../hooks/useAuth";
import * as authApi from "./api";
import type { CurrentUser } from "./types";

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null | undefined>(undefined);

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    authApi.getCurrentUser().then(setUser, () => setUser(null));
    return () => setUnauthorizedHandler(() => {});
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const connected = await authApi.login(email, password);
    setUser(connected);
    return connected;
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
  }, []);

  const auth = useMemo(() => ({ user, login, logout }), [user, login, logout]);
  return <AuthContext value={auth}>{children}</AuthContext>;
}
