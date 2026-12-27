import { Button, ButtonLink } from "../../../components/Button";
import Icon from "../../../components/Icon";
import Stars from "../../../components/Stars";
import { formatDirhams } from "../../../utils/currency";
import { formatTimeRange, splitDate } from "../../../utils/date";
import { nextStep } from "../links";
import type { Mission } from "../types";
import MissionStatusBadge from "./MissionStatusBadge";

interface MissionRowProps {
  mission: Mission;
  /** Sans cette fonction, l'annulation n'est pas proposée. */
  onCancel?: (mission: Mission) => void;
}

export default function MissionRow({ mission, onCancel }: MissionRowProps) {
  const { day, month } = splitDate(mission.mission_date);
  const step = nextStep(mission);
  const isRemote = mission.work_mode === "distance";

  return (
    <li
      aria-label={mission.title}
      className="grid grid-cols-[52px_minmax(0,1fr)] items-center gap-x-3 gap-y-3 border-t border-line py-4 first:border-t-0 sm:grid-cols-[60px_minmax(0,1fr)_auto] sm:gap-x-[18px]"
    >
      <p className="self-start rounded-xl bg-cream py-2.5 text-center text-[22px] leading-none font-extrabold">
        {day}
        <small className="mt-1 block text-[13px] font-normal text-muted">{month}</small>
      </p>
      <div>
        <h3 className="font-bold">{mission.title}</h3>
        <p className="flex flex-wrap gap-x-3.5 gap-y-1 text-sm text-muted">
          <span>
            {mission.talent
              ? `${mission.talent.first_name} ${mission.talent.last_name}`
              : "Talent à trouver"}
          </span>
          <span className="inline-flex items-center gap-1">
            <Icon name="clock" className="size-[15px]" />
            {formatTimeRange(mission.start_time, mission.end_time)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Icon name={isRemote ? "video" : "pin"} className="size-[15px]" />
            {isRemote ? "À distance" : "Présentiel"}
          </span>
        </p>
        {mission.review && (
          <p className="mt-1 flex items-center gap-2 text-sm text-muted">
            Votre avis <Stars rating={mission.review.rating} />
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-2 empty:hidden">
          {step && (
            <ButtonLink
              to={step.url}
              variant="outline"
              aria-label={`${step.label} : ${mission.title}`}
            >
              {step.label}
            </ButtonLink>
          )}
          {mission.can_cancel && onCancel && (
            <Button
              variant="danger"
              onClick={() => onCancel(mission)}
              aria-label={`Annuler : ${mission.title}`}
            >
              Annuler
            </Button>
          )}
        </div>
      </div>
      <p className="col-start-2 flex items-center gap-2 font-bold sm:col-start-3 sm:grid sm:justify-items-end sm:gap-1.5">
        <MissionStatusBadge status={mission.status} />
        {formatDirhams(mission.estimated_amount)}
      </p>
    </li>
  );
}
