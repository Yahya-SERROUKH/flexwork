import { countLabel, formatNumber, formatShortDay } from "../labels";
import type { WeekCount } from "../types";
import { muted } from "./styles";

type Props = { weeks: WeekCount[] };

/** Barres par semaine. La dernière est la semaine en cours. */
export function WeeklyMissionsChart({ weeks }: Props) {
  const max = Math.max(1, ...weeks.map((week) => week.count));

  return (
    <div className="grid gap-3">
      <ol className="grid h-48 auto-cols-fr grid-flow-col gap-2">
        {weeks.map((week, index) => {
          const isCurrent = index === weeks.length - 1;
          const day = formatShortDay(week.week_start);
          const missions = countLabel(week.count, "mission réalisée", "missions réalisées");
          return (
            <li
              key={week.week_start}
              title={`Semaine du ${day} : ${missions}`}
              className="grid grid-rows-[minmax(0,1fr)_auto] text-center text-[13px]"
            >
              <span className="sr-only">
                Semaine du {day}
                {isCurrent && " (en cours)"} : {missions}
              </span>
              <div aria-hidden="true" className="flex flex-col items-center justify-end">
                <b>{formatNumber(week.count)}</b>
                {/* 85 % au maximum : la place restante est pour la valeur. */}
                <div
                  data-bar
                  className={`mt-1 w-full max-w-12 rounded-t ${isCurrent ? "bg-[#2f5190]" : "bg-[#f3c9a2]"}`}
                  style={{ height: `${(week.count / max) * 85}%` }}
                />
              </div>
              <span
                aria-hidden="true"
                className="border-t border-[#c5cee1] pt-1.5 text-[#56617b]"
              >
                {day}
              </span>
            </li>
          );
        })}
      </ol>
      <p className={muted}>En bleu : la semaine en cours, pas encore terminée.</p>
    </div>
  );
}
