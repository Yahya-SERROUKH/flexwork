import { useState } from "react";
import type { SubmitEvent } from "react";
import { useAction } from "../hooks/useAction";
import type { Profile, ProfileInput } from "../types";
import { errorBox, input, muted, primaryButton, readOnlyInput, secondaryButton } from "./styles";

type Props = {
  profile: Profile;
  onSave: (data: ProfileInput) => Promise<Profile>;
};

export function ProfileForm({ profile, onSave }: Props) {
  const [saved, setSaved] = useState<ProfileInput>(profile);
  const [firstName, setFirstName] = useState(profile.first_name);
  const [lastName, setLastName] = useState(profile.last_name);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const { busy, error, run } = useAction();
  const isUnchanged = firstName === saved.first_name && lastName === saved.last_name;

  const show = (values: ProfileInput) => {
    setFirstName(values.first_name);
    setLastName(values.last_name);
  };

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    setIsConfirmed(false);
    const isSaved = await run(async () => {
      const result = await onSave({ first_name: firstName.trim(), last_name: lastName.trim() });
      setSaved(result);
      show(result);
    });
    setIsConfirmed(isSaved);
  };

  return (
    <form className="grid gap-4" onSubmit={submit} onChange={() => setIsConfirmed(false)}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-medium">
          Prénom
          <input
            className={input}
            autoComplete="given-name"
            required
            maxLength={100}
            disabled={busy}
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Nom
          <input
            className={input}
            autoComplete="family-name"
            required
            maxLength={100}
            disabled={busy}
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
          />
        </label>
      </div>
      <div className="grid gap-1.5">
        <label className="grid gap-1.5 text-sm font-medium">
          E-mail
          <input
            type="email"
            className={readOnlyInput}
            readOnly
            aria-describedby="email-help"
            value={profile.email}
          />
        </label>
        <p id="email-help" className={muted}>
          L’e-mail sert à se connecter. Il ne peut pas encore être modifié ici.
        </p>
      </div>
      {error && (
        <p role="alert" className={errorBox}>
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <p role="status" className={muted}>
          {isConfirmed && "Modifications enregistrées."}
        </p>
        <button
          type="button"
          className={secondaryButton}
          disabled={busy || isUnchanged}
          onClick={() => run(async () => show(saved))}
        >
          Annuler
        </button>
        <button type="submit" className={primaryButton} disabled={busy || isUnchanged}>
          Enregistrer
        </button>
      </div>
    </form>
  );
}
