import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";

import { AuthLayout } from "./AuthLayout";
import { useAuth } from "./AuthContext";
import { ApiError, login } from "./api";
import type { RegisterPayload } from "./api";
import { Field, SelectField } from "./Field";
import { PasswordStrength } from "./PasswordStrength.tsx";
import { RoleTabs } from "./RoleTabs";
import type { AccountRole } from "./RoleTabs";
import { SECTORS, ZONES } from "./constants";

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [role, setRole] = useState<AccountRole>(() => params.get("role") === "client" ? "client" : "talent");
  const [step, setStep] = useState(0);
  const lastStep = role === "client" ? 2 : 1;
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [zone, setZone] = useState<string>(ZONES[0]);
  const [password, setPassword] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [sector, setSector] = useState<string>(SECTORS[0]);
  const [address, setAddress] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    if (step < lastStep) { setStep(step + 1); return; }

    if (password.length < 10) {
      setFieldErrors({ password: "Le mot de passe doit contenir au moins 10 caractères" });
      return;
    }
    if (!consentAccepted) {
      setFieldErrors({
        consent_accepted: "Vous devez accepter le traitement de vos données (loi 09-08)",
      });
      return;
    }

    const payload: RegisterPayload = {
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      email: email.trim().toLowerCase(),
      password,
      phone_number: phoneNumber.trim(),
      role,
      zone,
      consent_accepted: true,
      ...(role === "client"
        ? {
            company_name: companyName.trim(),
            sector,
            address: address.trim(),
          }
        : {}),
    };

    setSubmitting(true);
    try {
      await register(payload);
      const state = { created: true, email: payload.email };
      try {
        const result = await login(payload.email, password);
        if (!("challenge_id" in result)) {
          throw new Error("Connexion directe inattendue après inscription");
        }
        navigate("/auth/connexion", { replace: true, state: { ...state, challenge_id: result.challenge_id } });
      } catch (error) {
        navigate("/auth/connexion", { replace: true, state: {
          ...state, deliveryError: error instanceof Error ? error.message : "Envoi du code indisponible.",
        } });
      }
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
        setFieldErrors(error.fieldErrors);
        if (["first_name", "last_name", "email", "phone_number", "zone"].some(key => key in error.fieldErrors)) setStep(0);
        else if (role === "client" && ["company_name", "sector", "address"].some(key => key in error.fieldErrors)) setStep(1);
      } else {
        setErrorMessage("Une erreur inattendue est survenue.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout view={role}>
      <h1 className="mb-6 text-3xl font-bold">Créer un compte</h1>

      {step === 0 && <RoleTabs value={role} onChange={setRole} />}
      <p aria-live="polite" className="mb-3 text-sm font-semibold text-slate-600">
        {step + 1} / {lastStep + 1} · {step === 0 ? "Coordonnées" : step === lastStep ? "Sécurité du compte" : "Votre activité"}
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
        {step === 0 && <>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Prénom"
            autoComplete="given-name"
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            error={fieldErrors.first_name}
            required
          />
          <Field
            label="Nom"
            autoComplete="family-name"
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
            error={fieldErrors.last_name}
            required
          />
        </div>

        <Field
          label="E-mail"
          type="email"
          autoComplete="email"
          placeholder="salma@exemple.ma"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldErrors.email}
          hint={role === "talent" ? "Utilisez une adresse à laquelle vous avez accès pour recevoir votre code." : undefined}
          required
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Téléphone"
            type="tel"
            autoComplete="tel"
            placeholder="06 00 00 00 00"
            value={phoneNumber}
            onChange={(event) => setPhoneNumber(event.target.value)}
            error={fieldErrors.phone_number}
            required
          />
          <SelectField
            label="Zone"
            value={zone}
            onChange={(event) => setZone(event.target.value)}
            error={fieldErrors.zone}
          >
            {ZONES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </SelectField>
        </div>

        </>}
        {role === "client" && step === 1 ? (
          <div className="space-y-4 rounded-xl border border-[#1C2E6B]/10 bg-[#FBF6EE] p-4">
            <Field
              label="Nom ou raison sociale"
              value={companyName}
              onChange={(event) => setCompanyName(event.target.value)}
              error={fieldErrors.company_name}
              required
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SelectField
                label="Secteur"
                value={sector}
                onChange={(event) => setSector(event.target.value)}
                error={fieldErrors.sector}
              >
                {SECTORS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </SelectField>
              <Field
                label="Adresse"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                error={fieldErrors.address}
                required
              />
            </div>
          </div>
        ) : null}

        {step === lastStep && <>
        <div>
          <Field
            label="Mot de passe"
            type="password"
            autoComplete="new-password"
            minLength={10}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={fieldErrors.password}
            required
          />
          <PasswordStrength password={password} />
        </div>

        <label className="block text-xs text-[#6B7280]">
          <input
            type="checkbox"
            required
            checked={consentAccepted}
            onChange={(event) => setConsentAccepted(event.target.checked)}
            className="mr-2 accent-[#1C2E6B]"
          />
          J'accepte le traitement de mes données personnelles conformément à la loi 09-08.
        </label>
        {fieldErrors.consent_accepted ? (
          <span className="block text-xs text-red-600" role="alert">
            {fieldErrors.consent_accepted}
          </span>
        ) : null}

        </>}
        <div className="flex gap-3">
          {step > 0 && <button type="button" disabled={submitting} onClick={() => setStep(step - 1)} className="rounded-xl border border-slate-300 px-4">Retour</button>}
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-[#1C2E6B] py-3 font-semibold text-white transition hover:bg-[#14224F] disabled:opacity-60"
        >
          {step < lastStep ? "Continuer" : submitting ? "Création..." : "Créer mon compte"}
        </button>
        </div>
      </form>

      <p className="mt-5 text-center text-sm text-[#6B7280]">
        Déjà inscrit ?{" "}
        <Link to="/auth/connexion" className="font-semibold text-[#1C2E6B] hover:underline">
          Se connecter
        </Link>
      </p>
    </AuthLayout>
  );
}
