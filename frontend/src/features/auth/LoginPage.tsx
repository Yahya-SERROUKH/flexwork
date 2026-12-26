import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { AuthLayout } from "./AuthLayout";
import { useAuth } from "./AuthContext";
import { ApiError, login } from "./api";
import { Field } from "./Field";

export function LoginPage() {
  const { completeLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const createdAccount = Boolean((location.state as { created?: boolean } | null)?.created);
  const [email, setEmail] = useState<string>(location.state?.email ?? "");
  const [challenge, setChallenge] = useState<string>(location.state?.challenge_id ?? "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(location.state?.deliveryError ?? null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      if (!challenge) {
        const result = await login(email.trim(), password);
        setChallenge(result.challenge_id);
        setPassword("");
        return;
      }
      await completeLogin(challenge, code);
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
    <AuthLayout view="login">
      <h1 className="mb-6 text-3xl font-bold">{challenge ? "Vérifiez votre e-mail" : "Se connecter"}</h1>


      {createdAccount && !challenge ? (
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

      <form onSubmit={handleSubmit} className="space-y-4">
        {challenge ? <>
          <p>Entrez le code envoyé à <strong>{email}</strong>. Il est valable 10 minutes.</p>
          <Field label="Code à six chiffres" value={code} inputMode="numeric" autoComplete="one-time-code"
            pattern="[0-9]{6}" maxLength={6} autoFocus required onChange={event => setCode(event.target.value)} />
          <button type="button" className="text-sm underline" onClick={() => {
            setChallenge(""); setCode(""); setErrorMessage(null);
          }}>Recommencer avec mon mot de passe</button>
        </> : <>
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
          required
        />

        </>}
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-[#1C2E6B] py-3 font-semibold text-white transition hover:bg-[#14224F] disabled:opacity-60"
        >
          {submitting ? "Veuillez patienter…" : challenge ? "Confirmer la connexion" : "Recevoir mon code"}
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
