import { useEffect, useState } from "react";
import type { ReactNode } from "react";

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

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  async function completeLogin(challenge: string, code: string): Promise<AuthUser> {
    const response = await verifyLogin(challenge, code);
    setUser(response.user);
    return response.user;
  }

  async function verifyTotp(mfaToken: string, code: string): Promise<AuthUser> {
    const response = await verifyTotpRequest(mfaToken, code);
    setUser(response.user);
    return response.user;
  }

  async function activateTotp(mfaToken: string, code: string): Promise<string[]> {
    const response = await activateTotpRequest(mfaToken, code);
    setUser(response.user);
    return response.backup_codes;
  }

  async function register(payload: RegisterPayload): Promise<AuthUser> {
    const response = await registerRequest(payload);
    return response.user;
  }

  async function logout(): Promise<void> {
    await logoutRequest();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, completeLogin, verifyTotp, activateTotp, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
