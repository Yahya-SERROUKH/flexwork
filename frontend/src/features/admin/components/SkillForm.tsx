import { useState } from "react";
import type { SubmitEvent } from "react";
import { useAction } from "../hooks/useAction";
import type { Skill, SkillInput } from "../types";
import { errorBox, input, primaryButton, secondaryButton } from "./styles";

type Props = {
  /** Compétence à modifier. Absente pour un ajout. */
  skill?: Skill;
  onSubmit: (data: SkillInput) => Promise<unknown>;
  onCancel?: () => void;
};

export function SkillForm({ skill, onSubmit, onCancel }: Props) {
  const [name, setName] = useState(skill?.name ?? "");
  const [category, setCategory] = useState(skill?.category ?? "");
  const [description, setDescription] = useState(skill?.description ?? "");
  const { busy, error, run } = useAction();
  const suffix = skill ? ` de ${skill.name}` : " de la nouvelle compétence";

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    const data = {
      name: name.trim(),
      category: category.trim(),
      description: description.trim() || null,
    };
    if ((await run(() => onSubmit(data))) && !skill) {
      setName("");
      setCategory("");
      setDescription("");
    }
  };

  return (
    <form className="grid gap-3" onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          className={input}
          aria-label={`Nom${suffix}`}
          placeholder={skill ? "Nom" : "Nouvelle compétence"}
          required
          maxLength={150}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <input
          className={input}
          aria-label={`Catégorie${suffix}`}
          placeholder="Catégorie"
          required
          maxLength={100}
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        />
      </div>
      <textarea
        className={input}
        aria-label={`Description${suffix}`}
        placeholder="Description (facultative)"
        rows={2}
        maxLength={1000}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      {error && (
        <p role="alert" className={errorBox}>
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={primaryButton} disabled={busy}>
          {skill ? "Enregistrer" : "Ajouter"}
        </button>
        {onCancel && (
          <button type="button" className={secondaryButton} onClick={onCancel}>
            Annuler
          </button>
        )}
      </div>
    </form>
  );
}
