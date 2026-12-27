import { Navigate } from "react-router-dom";
import type { RouteObject } from "react-router-dom";
import { AccountPage } from "./AccountPage";
import { AdminLoginPage } from "./AdminLoginPage";
import { LandingPage } from "./LandingPage";
import { LoginPage } from "./LoginPage";
import { RegisterPage } from "./RegisterPage";

export default [
  { path: "/", element: <LandingPage /> },
  { path: "/auth", element: <Navigate to="/auth/connexion" replace /> },
  { path: "/auth/connexion", element: <LoginPage /> },
  { path: "/auth/inscription", element: <RegisterPage /> },
  { path: "/auth/admin", element: <AdminLoginPage /> },
  { path: "/auth/espace", element: <AccountPage /> },
  { path: "/client/connexion", element: <Navigate to="/auth/connexion" replace /> },
] satisfies RouteObject[];
