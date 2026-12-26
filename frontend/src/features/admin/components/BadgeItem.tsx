import { useState } from "react";
import { BADGE_STATUS_LABELS, formatDate } from "../labels";
import type { Badge, BadgeDecision } from "../types";
import { grayTag, greenTag, muted, primaryButton, redTag, secondaryButton } from "./styles";

const STATUS_TAGS = { en_attente: redTag, valide: greenTag, refuse: grayTag };
const DECISIONS: Record<BadgeDecision, string> = { refuse: "Refuser", valide: "Valider" };

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

function Proof({ badge }: { badge: Badge }) {
  if (badge.proof_url && URL.canParse(badge.proof_url)) {
    // Le site est affiché : le lien vient de l'utilisateur, l'admin doit voir où il mène.
    return (
      <a
        className="font-bold text-[#2f5190] underline"
        href={badge.proof_url}
        target="_blank"
        rel="noopener noreferrer"
      >
        Voir le justificatif ({new URL(badge.proof_url).host})
      </a>
    );
  }
  if (badge.proof_url || badge.proof_blocked) {
    return <span className="text-[#a32615]">Justificatif bloqué : lien non sûr</span>;
  }
  return <span>Aucun justificatif</span>;
}

type Props = {
  badge: Badge;
  busy: boolean;
  onDecide: (status: BadgeDecision) => Promise<unknown>;
};

export function BadgeItem({ badge, busy, onDecide }: Props) {
  const [decision, setDecision] = useState<BadgeDecision | null>(null);

  const confirm = async (status: BadgeDecision) => {
    await onDecide(status);
    setDecision(null);
  };

  return (
    <article className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-1 basis-60 items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 flex-none place-items-center rounded-full bg-[#f3c9a2] text-sm font-bold"
        >
          {initials(badge.user.name)}
        </span>
        <div className="min-w-0 wrap-anywhere">
          <h2 className="inline font-bold">{badge.user.name}</h2>{" "}
          <span className={STATUS_TAGS[badge.status]}>{BADGE_STATUS_LABELS[badge.status]}</span>
          <p className={muted}>
            Badge {badge.badge_type}, demandé le {formatDate(badge.requested_at)}
          </p>
          <p className="text-sm">
            <Proof badge={badge} />
          </p>
          {badge.reviewed_at && (
            <p className={muted}>
              Décidé le {formatDate(badge.reviewed_at)}
              {badge.reviewed_by && ` par ${badge.reviewed_by.name}`}
            </p>
          )}
        </div>
      </div>

      {badge.status === "en_attente" && (
        <div className="flex flex-wrap items-center gap-2">
          {decision ? (
            <>
              <span className="text-sm">{DECISIONS[decision]} définitivement ?</span>
              <button
                type="button"
                className={primaryButton}
                disabled={busy}
                onClick={() => confirm(decision)}
              >
                Confirmer
              </button>
              <button type="button" className={secondaryButton} onClick={() => setDecision(null)}>
                Annuler
              </button>
            </>
          ) : (
            (Object.keys(DECISIONS) as BadgeDecision[]).map((key) => (
              <button
                key={key}
                type="button"
                className={key === "valide" ? primaryButton : secondaryButton}
                aria-label={`${DECISIONS[key]} le badge ${badge.badge_type} de ${badge.user.name}`}
                onClick={() => setDecision(key)}
              >
                {DECISIONS[key]}
              </button>
            ))
          )}
        </div>
      )}
    </article>
  );
}
