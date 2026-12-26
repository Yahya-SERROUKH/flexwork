import { useState } from "react";
import { updateZone } from "../api";
import { useAction } from "../hooks/useAction";
import type { Zone } from "../types";
import { errorBox, linkButton, muted } from "./styles";
import { ZoneForm } from "./ZoneForm";

type Props = { zone: Zone; onChange: () => void };

export function ZoneRow({ zone, onChange }: Props) {
  const [editing, setEditing] = useState(false);
  const { busy, error, run } = useAction();

  if (editing) {
    return (
      <ZoneForm
        zone={zone}
        onSubmit={async (name) => {
          await updateZone(zone.id, { name });
          setEditing(false);
          onChange();
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }

  // Une zone n'est jamais supprimée : « Retirer » la désactive.
  const toggle = async () => {
    if (await run(() => updateZone(zone.id, { is_active: !zone.is_active }))) onChange();
  };
  const toggleLabel = zone.is_active ? "Retirer" : "Réactiver";

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1 basis-40 wrap-anywhere">
          <b className={zone.is_active ? "" : "text-[#56617b]"}>{zone.name}</b>{" "}
          {!zone.is_active && <span className={muted}>Désactivée</span>}
        </div>
        <div className="flex">
          <button
            type="button"
            className={linkButton}
            aria-label={`Modifier ${zone.name}`}
            onClick={() => setEditing(true)}
          >
            Modifier
          </button>
          <button
            type="button"
            className={linkButton}
            aria-label={`${toggleLabel} ${zone.name}`}
            disabled={busy}
            onClick={toggle}
          >
            {toggleLabel}
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className={errorBox}>
          {error}
        </p>
      )}
    </div>
  );
}
