import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { AuthContext } from "./AuthContext";
import { fetchMe, login as loginRequest, logout as logoutRequest, register as registerRequest } from "./api";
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

  async function login(email: string, password: string): Promise<AuthUser> {
    const response = await loginRequest(email, password);
    setUser(response.user);
    return response.user;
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
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
