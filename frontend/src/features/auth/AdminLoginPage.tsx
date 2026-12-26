import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { AuthLayout } from "./AuthLayout";
import { ApiError, login } from "./api";
import { Field } from "./Field";

/**
 * Small dedicated page for administrator credentials.
 * After the password step, navigation continues on the login page
 * (Google Authenticator setup or code entry, then backup codes).
 */
export function AdminLoginPage() {
  const navigate = useNavigate();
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
      const result = await login(email.trim(), password);
      setPassword("");
      if ("challenge_id" in result) {
        navigate("/auth/connexion", {
          replace: true,
          state: { email: email.trim(), challenge_id: result.challenge_id },
        });
      } else {
        navigate("/auth/connexion", {
          replace: true,
          state: {
            email: email.trim(),
            mfa_token: result.mfa_token,
            totp_setup: result.totp_setup,
          },
        });
      }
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
    <AuthLayout view="login">
      <h1 className="mb-2 text-3xl font-bold">Connexion administrateur</h1>
      <p className="mb-6 text-sm text-[#6B7280]">
        Espace réservé. Après votre mot de passe, la confirmation se fera par
        Google Authenticator.
      </p>

      {errorMessage ? (
        <div
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          role="alert"
        >
          {errorMessage}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field
          label="E-mail"
          type="email"
          autoComplete="email"
          placeholder="admin@waggle.ma"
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
          required
        />
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-[#1C2E6B] py-3 font-semibold text-white transition hover:bg-[#14224F] disabled:opacity-60"
        >
          {submitting ? "Veuillez patienter…" : "Continuer (2FA admin)"}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-[#9CA3AF]">
        <Link to="/auth/connexion" className="hover:underline">
          ← Retour à la connexion classique
        </Link>
      </p>
    </AuthLayout>
  );
}
