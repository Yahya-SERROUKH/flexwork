import Avatar from "../../../components/Avatar";
import Badge from "../../../components/Badge";
import { ButtonLink } from "../../../components/Button";
import Icon from "../../../components/Icon";
import { formatScore } from "../../../utils/currency";
import type { Slot, TalentMatch } from "../types";
import AvailabilityBar from "./AvailabilityBar";
import CompatibilityRing from "./CompatibilityRing";

interface TalentResultCardProps {
  talent: TalentMatch;
  slot: Slot;
  /** Paramètres de la recherche, conservés dans les liens. */
  search: string;
  onToggleFavorite: (talent: TalentMatch) => void;
}

export default function TalentResultCard({
  talent,
  slot,
  search,
  onToggleFavorite,
}: TalentResultCardProps) {
  const name = `${talent.first_name} ${talent.last_name}`;
  const profileUrl = `/client/talents/${talent.id}`;

  return (
    <article
      aria-label={name}
      className="grid grid-rows-[auto_auto_auto_1fr_auto] gap-4 rounded-3xl border border-line bg-white p-5 transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-xl"
    >
      <div className="flex items-start gap-3.5">
        <CompatibilityRing value={talent.compatibility}>
          <Avatar name={name} picture={talent.profile_picture} className="size-[62px] text-xl" />
        </CompatibilityRing>
        <div className="min-w-0 grow pt-1">
          <h3 className="text-lg leading-tight font-bold">{name}</h3>
          <p className="flex flex-wrap gap-x-3 text-sm text-muted">
            <span className="first-letter:uppercase">{talent.status_label}</span>
            {talent.zone && (
              <span className="inline-flex items-center gap-1">
                <Icon name="pin" className="size-[15px]" />
                {talent.zone}
              </span>
            )}
          </p>
          <p className="text-sm font-bold text-clay">{talent.compatibility} % compatible</p>
        </div>
        <button
          type="button"
          aria-pressed={talent.is_favorite}
          aria-label={`Favori : ${name}`}
          onClick={() => onToggleFavorite(talent)}
          className={`-mt-1.5 -mr-1.5 grid size-11 shrink-0 place-items-center rounded-full hover:bg-mist ${talent.is_favorite ? "text-coral" : "text-muted"}`}
        >
          <Icon name="heart" filled={talent.is_favorite} />
        </button>
      </div>

      <AvailabilityBar slot={slot} freeFrom={talent.free_from} freeUntil={talent.free_until} />

      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {talent.reliability_score > 0 ? (
            <>
              <Icon name="star" filled className="size-4 text-coral" />
              <b>{formatScore(talent.reliability_score)}</b>
              <span className="text-[13px] text-muted">
                ({talent.completed_missions} mission{talent.completed_missions > 1 && "s"})
              </span>
            </>
          ) : (
            <span className="text-[13px] text-muted">Nouveau sur Waggle</span>
          )}
          {talent.is_verified && (
            <Badge tone="green">
              <Icon name="shield" className="size-3.5" />
              Vérifié
            </Badge>
          )}
        </div>
        <span className="text-[22px] leading-none font-extrabold tracking-tight whitespace-nowrap">
          {talent.hourly_rate.toLocaleString("fr-FR")} DH
          <small className="text-[13px] font-normal tracking-normal text-muted"> /h</small>
        </span>
      </div>

      <div className="flex flex-wrap content-start gap-1.5">
        {talent.skills.map((skill) => (
          <Badge key={skill}>{skill}</Badge>
        ))}
      </div>

      <div className="flex gap-2.5 self-end">
        <ButtonLink
          variant="outline"
          className="grow px-3"
          to={{ pathname: profileUrl, search }}
          aria-label={`Voir le profil de ${name}`}
        >
          Voir le profil
        </ButtonLink>
        <ButtonLink
          className="grow px-3"
          to={{ pathname: `${profileUrl}/proposer`, search }}
          aria-label={`Proposer une mission à ${name}`}
        >
          Proposer
        </ButtonLink>
      </div>
    </article>
  );
}
