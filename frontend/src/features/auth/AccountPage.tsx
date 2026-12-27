import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";

import { AuthLayout } from "./AuthLayout";
import { useAuth } from "./AuthContext";
import { BRAND_NAME } from "./constants";

export function AccountPage() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  if (loading) {
    return (
      <AuthLayout>
        <p className="text-center text-sm text-[#6B7280]">Chargement de votre espace...</p>
      </AuthLayout>
    );
  }

  if (!user) {
    return <Navigate to="/auth/connexion" replace />;
  }

  // L'espace Client a maintenant son dashboard dédié. WorkPanel appartient à
  // l'ancien contrat /missions (liste brute), remplacé par les pages paginées.
  if (user.role === "client") {
    return <Navigate to="/client" replace />;
  }
  if (user.role === "talent") return <Navigate to="/talent" replace />;
  if (user.role === "admin") return <Navigate to="/admin" replace />;

  async function handleLogout() {
    setError(null);
    try {
      await logout();
      navigate("/auth/connexion", { replace: true });
    } catch {
      setError("Impossible de se déconnecter. Réessayez.");
    }
  }

  return (
    <AuthLayout>
      <div className="mb-4 inline-block rounded-full bg-[#E8EEF8] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[#1C2E6B]">
        Espace {user.role}
      </div>
      <h1 className="text-3xl font-bold">
        Bienvenue sur {BRAND_NAME}, {user.first_name}
      </h1>
      <p className="mt-3 text-sm text-[#6B7280]">
        Connecté en tant que <span className="font-medium text-[#1C2E6B]">{user.email}</span>
      </p>

      {user.role === "admin" ? (
        <p className="mt-3 inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
          Administrateur · 2FA Google Authenticator {user.totp_enabled ? "activée" : "non activée"}
        </p>
      ) : null}

      {error ? (
        <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        onClick={handleLogout}
        className="mt-8 rounded-xl border border-[#1C2E6B] px-5 py-2.5 text-sm font-semibold text-[#1C2E6B] transition hover:bg-[#E8EEF8]"
      >
        Se déconnecter
      </button>
    </AuthLayout>
  );
}
