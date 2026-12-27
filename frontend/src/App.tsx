import { BrowserRouter, Navigate, useRoutes } from "react-router-dom";
import type { RouteObject } from "react-router-dom";
import { ButtonLink } from "./components/Button";
import { EmptyState } from "./components/Feedback";
import ToastProvider from "./components/ToastProvider";
import AuthProvider from "./features/auth/AuthProvider";

const files = import.meta.glob<RouteObject[]>("./features/*/routes.tsx", { eager: true, import: "default" });
const routes: RouteObject[] = [
  { path: "/connexion", element: <Navigate to="/auth/connexion" replace /> },
  { path: "/inscription", element: <Navigate to="/auth/inscription" replace /> },
  ...Object.values(files).flat(),
  { path: "*", element: <main className="mx-auto max-w-xl px-4 py-16"><EmptyState title="Cette page n’existe pas"><ButtonLink to="/">Retour à l’accueil</ButtonLink></EmptyState></main> },
];

export function AppRoutes() { return useRoutes(routes); }

export default function App() {
  return <BrowserRouter>
    <ToastProvider>
      <AuthProvider><AppRoutes /></AuthProvider>
    </ToastProvider>
  </BrowserRouter>;
}
