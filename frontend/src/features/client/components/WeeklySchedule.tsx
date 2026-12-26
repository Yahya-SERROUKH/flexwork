import {
  WEEKDAYS,
  formatLongDate,
  formatTime,
  formatTimeRange,
  toMinutes,
} from "../../../utils/date";
import type { Slot } from "../../search/types";
import type { WeeklySlot } from "../types";

const DAY_START = 6 * 60;
const DAY_LENGTH = 17 * 60; // de 6h à 23h

function position(start: string, end: string) {
  const top = Math.max(toMinutes(start) - DAY_START, 0);
  const bottom = Math.min(toMinutes(end) - DAY_START, DAY_LENGTH);
  return {
    top: `${(top / DAY_LENGTH) * 100}%`,
    height: `${(Math.max(bottom - top, 0) / DAY_LENGTH) * 100}%`,
  };
}

/** 0 = lundi, comme dans l'API. */
function weekdayIndex(isoDate: string): number {
  return (new Date(`${isoDate}T12:00:00`).getDay() + 6) % 7;
}

interface WeeklyScheduleProps {
  slots: WeeklySlot[];
  /** Créneau recherché, montré sur son jour. */
  searched: Slot | null;
}

/** Semaine habituelle d'un talent, en lecture seule. */
export default function WeeklySchedule({ slots, searched }: WeeklyScheduleProps) {
  const searchedDay = searched && weekdayIndex(searched.date);
  return (
    <>
      <ul className="grid grid-cols-7 gap-1 sm:gap-2">
        {WEEKDAYS.map((day, index) => (
          <li key={day} className="grid gap-2 text-center text-sm font-semibold">
            {day}
            <div className="relative h-[260px] rounded-[10px] bg-[#eef0f5]">
              {slots
                .filter((slot) => slot.day_of_week === index)
                .map((slot) => (
                  <p
                    key={slot.start_time}
                    className="absolute inset-x-0 flex flex-col justify-between overflow-hidden rounded-lg bg-peach py-1 text-[11px] leading-snug font-medium sm:text-[13px]"
                    style={position(slot.start_time, slot.end_time)}
                  >
                    <span>{formatTime(slot.start_time)}</span>
                    <span>{formatTime(slot.end_time)}</span>
                  </p>
                ))}
              {searched && index === searchedDay && (
                <i
                  className="absolute left-1 w-1.5 rounded-full bg-brand sm:left-2 sm:w-2.5"
                  style={position(searched.start, searched.end)}
                />
              )}
            </div>
          </li>
        ))}
      </ul>
      {searched && (
        <p className="flex items-center gap-2 text-[13px] text-muted">
          <i className="h-3.5 w-2 rounded-full bg-brand" />
          Votre créneau : {formatLongDate(searched.date)},{" "}
          {formatTimeRange(searched.start, searched.end)}
        </p>
      )}
    </>
  );
}
