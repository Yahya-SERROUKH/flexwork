import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Button } from "../components/Button";
import { EmptyState, Loading } from "../components/Feedback";
import type { UserRole } from "../features/auth/types";
import { useAuth } from "../hooks/useAuth";

/**
 * Confort de navigation uniquement : les droits réels sont vérifiés par l'API.
 */
export default function ProtectedRoute({
  role,
  children,
}: {
  role: UserRole;
  children: ReactNode;
}) {
  const { user, logout } = useAuth();
  const { pathname, search } = useLocation();

  if (user === undefined) return <Loading />;
  if (user === null)
    return <Navigate to="/connexion" replace state={{ from: pathname + search }} />;
  if (user.role !== role) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <EmptyState title="Cet espace ne correspond pas à votre compte">
          <p className="text-muted">Vous êtes connecté en tant que {user.display_name}.</p>
          <Button onClick={() => void logout()}>Changer de compte</Button>
        </EmptyState>
      </main>
    );
  }
  return children;
}
