import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { AuthLayout } from "./AuthLayout";
import { useAuth } from "./AuthContext";
import { ApiError } from "./api";
import { Field } from "./Field";
import { RoleTabs } from "./RoleTabs";
import type { AccountRole } from "./RoleTabs";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const createdAccount = Boolean((location.state as { created?: boolean } | null)?.created);
  const [role, setRole] = useState<AccountRole>("talent");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      await login(email.trim(), password);
      navigate("/auth/espace", { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
        setFieldErrors(error.fieldErrors);
      } else {
        setErrorMessage("Une erreur inattendue est survenue.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <h1 className="mb-6 text-3xl font-bold">Se connecter</h1>

      <RoleTabs value={role} onChange={setRole} />

      {createdAccount ? (
        <div
          className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
          role="status"
        >
          Compte créé ! Connectez-vous pour accéder à votre espace.
        </div>
      ) : null}

      {errorMessage ? (
        <div
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          role="alert"
        >
          {errorMessage}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Field
          label="E-mail"
          type="email"
          autoComplete="email"
          placeholder="salma@exemple.ma"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldErrors.email}
          required
        />
        <Field
          label="Mot de passe"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••••"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldErrors.password}
          hint="10 caractères minimum"
          required
        />

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-[#1C2E6B] py-3 font-semibold text-white transition hover:bg-[#14224F] disabled:opacity-60"
        >
          {submitting ? "Connexion..." : "Se connecter"}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-[#6B7280]">
        Pas encore de compte ?{" "}
        <Link to="/auth/inscription" className="font-semibold text-[#1C2E6B] hover:underline">
          Créer un compte
        </Link>
      </p>
    </AuthLayout>
  );
}
