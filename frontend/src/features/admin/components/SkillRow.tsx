import { useState } from "react";
import { deleteSkill, updateSkill } from "../api";
import { useAction } from "../hooks/useAction";
import type { Skill } from "../types";
import { SkillForm } from "./SkillForm";
import { dangerButton, errorBox, linkButton, muted, secondaryButton } from "./styles";

type Props = { skill: Skill; onChange: () => void };

export function SkillRow({ skill, onChange }: Props) {
  const [mode, setMode] = useState<"view" | "edit" | "confirm">("view");
  const { busy, error, run } = useAction();

  if (mode === "edit") {
    return (
      <SkillForm
        skill={skill}
        onSubmit={async (data) => {
          await updateSkill(skill.id, data);
          setMode("view");
          onChange();
        }}
        onCancel={() => setMode("view")}
      />
    );
  }

  const remove = async () => {
    if (await run(() => deleteSkill(skill.id))) onChange();
    else setMode("view");
  };

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1 basis-40 wrap-anywhere">
          <b>{skill.name}</b> <span className={muted}>{skill.category}</span>
          {skill.description && (
            <p className={`${muted} whitespace-pre-line`}>{skill.description}</p>
          )}
        </div>
        {mode === "view" && (
          <div className="flex">
            <button
              type="button"
              className={linkButton}
              aria-label={`Modifier ${skill.name}`}
              onClick={() => setMode("edit")}
            >
              Modifier
            </button>
            <button
              type="button"
              className={linkButton}
              aria-label={`Retirer ${skill.name}`}
              onClick={() => setMode("confirm")}
            >
              Retirer
            </button>
          </div>
        )}
      </div>
      {mode === "confirm" && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">Supprimer définitivement ?</span>
          <button type="button" className={dangerButton} disabled={busy} onClick={remove}>
            Supprimer
          </button>
          <button type="button" className={secondaryButton} onClick={() => setMode("view")}>
            Annuler
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className={errorBox}>
          {error}
        </p>
      )}
    </div>
  );
}
