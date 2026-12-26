import { useState } from "react";
import type { SubmitEvent } from "react";
import { useAction } from "../hooks/useAction";
import type { ReportDecision } from "../types";
import { errorBox, input, primaryButton, secondaryButton } from "./styles";

const DECISIONS = {
  traite: "Traité (signalement fondé)",
  rejete: "Rejeté (signalement non fondé)",
};

type Props = {
  onSubmit: (decision: ReportDecision) => Promise<unknown>;
  onCancel: () => void;
};

export function ReportForm({ onSubmit, onCancel }: Props) {
  const [status, setStatus] = useState<ReportDecision["status"] | null>(null);
  const [note, setNote] = useState("");
  const { busy, error, run } = useAction();

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (status) await run(() => onSubmit({ status, admin_note: note.trim() }));
  };

  return (
    <form className="grid gap-3" onSubmit={submit}>
      <fieldset className="flex flex-wrap gap-x-6">
        <legend className="text-sm font-bold">Décision</legend>
        {(Object.keys(DECISIONS) as ReportDecision["status"][]).map((key) => (
          <label key={key} className="flex min-h-11 items-center gap-2">
            <input
              type="radio"
              name="decision"
              required
              checked={status === key}
              onChange={() => setStatus(key)}
            />
            {DECISIONS[key]}
          </label>
        ))}
      </fieldset>
      <label className="grid gap-1.5 text-sm font-bold">
        Note (obligatoire)
        <textarea
          className={`${input} font-normal`}
          rows={3}
          required
          maxLength={1000}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      {error && (
        <p role="alert" className={errorBox}>
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={primaryButton} disabled={busy}>
          Clore le signalement
        </button>
        <button type="button" className={secondaryButton} onClick={onCancel}>
          Annuler
        </button>
      </div>
    </form>
  );
}
