import { useState } from "react";
import type { SubmitEvent } from "react";
import { useAction } from "../hooks/useAction";
import type { Zone } from "../types";
import { errorBox, input, primaryButton, secondaryButton } from "./styles";

type Props = {
  /** Zone à renommer. Absente pour un ajout. */
  zone?: Zone;
  onSubmit: (name: string) => Promise<unknown>;
  onCancel?: () => void;
};

export function ZoneForm({ zone, onSubmit, onCancel }: Props) {
  const [name, setName] = useState(zone?.name ?? "");
  const { busy, error, run } = useAction();

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    if ((await run(() => onSubmit(name.trim()))) && !zone) setName("");
  };

  return (
    <form className="grid gap-3" onSubmit={submit}>
      <div className="flex flex-wrap gap-2">
        <input
          className={`${input} min-w-40 flex-1`}
          aria-label={zone ? `Nom de ${zone.name}` : "Nouveau quartier"}
          placeholder={zone ? "Nom" : "Nouveau quartier"}
          required
          maxLength={150}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <button type="submit" className={primaryButton} disabled={busy}>
          {zone ? "Enregistrer" : "Ajouter"}
        </button>
        {onCancel && (
          <button type="button" className={secondaryButton} onClick={onCancel}>
            Annuler
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className={errorBox}>
          {error}
        </p>
      )}
    </form>
  );
}
