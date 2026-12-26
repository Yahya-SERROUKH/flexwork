import { Link } from "react-router-dom";
import { countLabel, formatNumber } from "../labels";
import type { Activity } from "../types";
import { card, muted, secondaryButton } from "./styles";
import { WeeklyMissionsChart } from "./WeeklyMissionsChart";

type FigureProps = { title: string; value: string; detail: string; highlighted?: boolean };

function Figure({ title, value, detail, highlighted = false }: FigureProps) {
  const colors = highlighted
    ? "border-[#2f5190] bg-[#2f5190] text-white"
    : "border-[#dfe4ee] bg-white";
  return (
    <section className={`rounded-2xl border p-6 ${colors}`}>
      <h2>{title}</h2>
      <p className="my-2 text-[44px] leading-none font-bold">{value}</p>
      <p className={highlighted ? "text-sm" : muted}>{detail}</p>
    </section>
  );
}

type TaskProps = { title: string; detail?: string; to: string; action: string; isEmpty: boolean };

function Task({ title, detail, to, action, isEmpty }: TaskProps) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 wrap-anywhere">
        <b>{title}</b>
        {detail && <p className={muted}>{detail}</p>}
      </div>
      {!isEmpty && (
        <Link to={to} className={secondaryButton}>
          {action}
        </Link>
      )}
    </li>
  );
}

type Props = { activity: Activity };

export function ActivityOverview({ activity }: Props) {
  const rate = activity.acceptance_rate;

  return (
    <>
      <div className="grid gap-5 sm:grid-cols-3">
        <Figure
          title="Missions réalisées"
          value={formatNumber(activity.missions_this_month)}
          detail="ce mois-ci"
          highlighted
        />
        <Figure
          title="Taux d’acceptation"
          value={rate === null ? "—" : `${rate} %`}
          detail={rate === null ? "aucune décision pour l’instant" : "des candidatures"}
        />
        <Figure
          title="Utilisateurs actifs"
          value={formatNumber(activity.active_users_this_week)}
          detail="cette semaine"
        />
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className={card} aria-labelledby="weeks-title">
          <h2 id="weeks-title" className="text-xl font-bold">
            Missions par semaine
          </h2>
          <WeeklyMissionsChart weeks={activity.missions_by_week} />
        </section>
        <section className={card} aria-labelledby="tasks-title">
          <h2 id="tasks-title" className="text-xl font-bold">
            À traiter
          </h2>
          <ul className="divide-y divide-[#dfe4ee]">
            <Task
              title={countLabel(activity.pending_badges, "demande de badge", "demandes de badge")}
              detail={activity.pending_badge_types.join(", ")}
              to="/admin/badges"
              action="Examiner"
              isEmpty={activity.pending_badges === 0}
            />
            <Task
              title={countLabel(activity.reported_accounts, "compte signalé", "comptes signalés")}
              to="/admin/comptes"
              action="Modérer"
              isEmpty={activity.reported_accounts === 0}
            />
          </ul>
        </section>
      </div>
    </>
  );
}
