import { request } from "../../api/client";
import type { CurrentUser } from "./types";

export function login(email: string, password: string): Promise<CurrentUser> {
  return request("/auth/login", { method: "POST", body: { email, password } });
}

export function logout(): Promise<void> {
  return request("/auth/logout", { method: "POST" });
}

export function getCurrentUser(): Promise<CurrentUser> {
  return request("/auth/me");
}
