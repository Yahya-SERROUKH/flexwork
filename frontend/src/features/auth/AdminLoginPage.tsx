import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ArrowLeft, ArrowRight, LockKeyhole } from "lucide-react";
import { BRAND_NAME } from "./constants";
import { ApiError, login } from "./api";
import { Field } from "./Field";
import { useResetOnBfcache } from "./useResetOnBfcache";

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

  // Coming back with the browser button must not resurrect typed credentials.
  useResetOnBfcache(() => {
    setEmail("");
    setPassword("");
    setErrorMessage(null);
    setFieldErrors({});
  });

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
    <div className="flex min-h-screen flex-col bg-[#f6f2eb] text-[#1c2e6b]">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-5 py-5 sm:px-8">
          <Link to="/" className="text-xl font-bold tracking-tight">{BRAND_NAME}</Link>
          <span className="border-l border-zinc-300 pl-4 text-sm text-zinc-600">Administration</span>
        </div>
      </header>
      <main className="grid flex-1 place-items-center px-4 py-10">
        <section aria-labelledby="admin-login-title" className="w-full max-w-md rounded-2xl border border-[#dedfdc] bg-[#fffefa] p-6 shadow-lg shadow-[#1c2e6b]/5 sm:p-9">
          <div className="mb-6 inline-flex rounded-xl border border-[#f4cbb8] bg-[#ffeadf] p-3 text-[#934a30]">
            <LockKeyhole aria-hidden="true" size={22} strokeWidth={1.5} />
          </div>
          <h1 id="admin-login-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">Connexion administrateur</h1>
          <p className="mb-7 mt-2 text-sm leading-relaxed text-zinc-600">
            Connectez-vous avec votre compte administrateur, puis confirmez votre identité.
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
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1c2e6b] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#304783] disabled:opacity-60"
            >
              {submitting ? "Veuillez patienter…" : "Continuer"}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </form>

          <div className="mt-6 border-t border-zinc-200 pt-5">
            <Link to="/auth/connexion" className="inline-flex items-center gap-2 text-sm text-[#475980] hover:text-[#1c2e6b] hover:underline">
              <ArrowLeft size={15} aria-hidden="true" /> Retour à la connexion classique
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
