import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { AuthLayout } from "./AuthLayout";
import { useAuth } from "./AuthContext";
import { ApiError, login } from "./api";
import type { TotpSetup } from "./api";
import { Field } from "./Field";

export function LoginPage() {
  const { completeLogin, verifyTotp, activateTotp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const createdAccount = Boolean((location.state as { created?: boolean } | null)?.created);
  const [email, setEmail] = useState<string>(location.state?.email ?? "");
  const [challenge, setChallenge] = useState<string>(location.state?.challenge_id ?? "");
  const [mfaToken, setMfaToken] = useState("");
  const [adminMode, setAdminMode] = useState(false);
  const [totpSetup, setTotpSetup] = useState<TotpSetup | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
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
      if (!challenge && !mfaToken) {
        const result = await login(email.trim(), password);
        setPassword("");
        if ("challenge_id" in result) {
          setChallenge(result.challenge_id);
        } else {
          setMfaToken(result.mfa_token);
          setTotpSetup(result.totp_setup);
        }
        return;
      }
      if (mfaToken && totpSetup) {
        const codes = await activateTotp(mfaToken, code.trim());
        setCode("");
        setBackupCodes(codes);
        return;
      }
      if (mfaToken) {
        await verifyTotp(mfaToken, code.trim());
        navigate("/auth/espace", { replace: true });
        return;
      }
      await completeLogin(challenge, code.trim());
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

  function restart() {
    setChallenge("");
    setMfaToken("");
    setTotpSetup(null);
    setCode("");
    setErrorMessage(null);
  }

  const title = backupCodes
    ? "Vos codes de secours"
    : mfaToken && totpSetup
      ? "Activez Google Authenticator"
      : mfaToken
        ? "Google Authenticator"
        : challenge
          ? "Vérifiez votre e-mail"
          : adminMode
            ? "Connexion administrateur"
            : "Se connecter";

  const submitLabel = submitting
    ? "Veuillez patienter…"
    : mfaToken && totpSetup
      ? "Valider et activer"
      : mfaToken
        ? "Vérifier et se connecter"
        : challenge
          ? "Confirmer la connexion"
          : adminMode
            ? "Continuer (2FA admin)"
            : "Se connecter";

  return (
    <AuthLayout view="login">
      <h1 className="mb-6 text-3xl font-bold">{title}</h1>

      {createdAccount && !challenge && !mfaToken ? (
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

      {backupCodes ? (
        <div>
          <p className="text-sm">
            Sauvegardez ces codes : ils sont affichés <strong>une seule fois</strong>. Chacun
            permet de se connecter si vous perdez votre téléphone.
          </p>
          <ul className="mt-4 grid grid-cols-2 gap-2" aria-label="Codes de secours">
            {backupCodes.map((backupCode) => (
              <li
                key={backupCode}
                className="rounded-lg bg-[#F7EAD8] px-3 py-2 text-center font-mono text-sm font-bold"
              >
                {backupCode}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => navigate("/auth/espace", { replace: true })}
            className="mt-6 w-full rounded-xl bg-[#1C2E6B] py-3 font-semibold text-white transition hover:bg-[#14224F]"
          >
            J’ai copié mes codes, continuer
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {challenge ? (
            <>
              <p>Entrez le code envoyé à <strong>{email}</strong>. Il est valable 10 minutes.</p>
              <Field label="Code à six chiffres" value={code} inputMode="numeric" autoComplete="one-time-code"
                pattern="[0-9]{6}" maxLength={6} autoFocus required onChange={event => setCode(event.target.value)} />
              <button type="button" className="text-sm underline" onClick={restart}>
                Recommencer avec mon mot de passe
              </button>
            </>
          ) : mfaToken && totpSetup ? (
            <>
              <ol className="list-decimal space-y-1 pl-5 text-sm">
                <li>Ouvrez <strong>Google Authenticator</strong> sur votre téléphone.</li>
                <li>Appuyez sur « + » puis « Scanner un code QR » et scannez celui-ci :</li>
              </ol>
              <img
                src={totpSetup.qr_code_data_uri}
                alt="QR code Google Authenticator"
                className="mx-auto w-52 rounded-xl border border-[#1C2E6B]/20 bg-white p-2"
              />
              <p className="text-xs text-[#6B7280]">
                Ou saisissez manuellement cette clé :{" "}
                <code className="break-all font-mono font-bold text-[#1C2E6B]">{totpSetup.secret}</code>
              </p>
              <Field label="Code à six chiffres affiché dans l’application" value={code} inputMode="numeric"
                autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} autoFocus required
                onChange={event => setCode(event.target.value)} />
              <button type="button" className="text-sm underline" onClick={restart}>
                Recommencer avec mon mot de passe
              </button>
            </>
          ) : mfaToken ? (
            <>
              <p className="text-sm">
                Saisissez le code à 6 chiffres de <strong>Google Authenticator</strong> —
                ou l’un de vos codes de secours.
              </p>
              <Field label="Code à 6 chiffres ou code de secours" value={code} inputMode="text"
                autoComplete="one-time-code" maxLength={16} autoFocus required
                onChange={event => setCode(event.target.value)} />
              <button type="button" className="text-sm underline" onClick={restart}>
                Recommencer avec mon mot de passe
              </button>
            </>
          ) : (
            <>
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
            </>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#1C2E6B] py-3 font-semibold text-white transition hover:bg-[#14224F] disabled:opacity-60"
          >
            {submitLabel}
          </button>
        </form>
      )}

      {!challenge && !mfaToken && !backupCodes ? (
        <>
          <p className="mt-5 text-center text-sm text-[#6B7280]">
            Pas encore de compte ?{" "}
            <Link to="/auth/inscription" className="font-semibold text-[#1C2E6B] hover:underline">
              Créer un compte
            </Link>
          </p>
          {adminMode ? (
            <>
              <p className="mt-4 rounded-lg bg-[#E8EEF8] px-3 py-2 text-center text-xs text-[#1C2E6B]">
                Mode administrateur : après votre mot de passe, la confirmation se fera par
                Google Authenticator.
              </p>
              <p className="mt-2 text-center text-xs text-[#9CA3AF]">
                <button type="button" onClick={() => setAdminMode(false)} className="hover:underline">
                  ← Retour à la connexion classique
                </button>
              </p>
            </>
          ) : (
            <p className="mt-4 text-center text-xs text-[#9CA3AF]">
              <button type="button" onClick={() => setAdminMode(true)} className="hover:underline">
                Se connecter en tant qu’administrateur
              </button>
            </p>
          )}
        </>
      ) : null}
    </AuthLayout>
  );
}
