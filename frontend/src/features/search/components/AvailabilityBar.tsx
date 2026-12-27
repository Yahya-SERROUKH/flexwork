import { formatTime, formatTimeRange, formatWeekday, toMinutes } from "../../../utils/date";
import type { Slot } from "../types";

const DAY_START = 6 * 60;
const DAY_END = 23 * 60;
const MARKS = ["08:00", "12:00", "16:00", "20:00"];
/** En dessous, l'horaire ne tient pas dans le bloc bleu. */
const MIN_LABEL_MINUTES = 4 * 60;

function toPercent(time: string): number {
  const minutes = Math.min(Math.max(toMinutes(time), DAY_START), DAY_END);
  return ((minutes - DAY_START) / (DAY_END - DAY_START)) * 100;
}

function position(start: string, end: string) {
  return { left: `${toPercent(start)}%`, width: `${toPercent(end) - toPercent(start)}%` };
}

interface AvailabilityBarProps {
  slot: Slot;
  freeFrom: string;
  freeUntil: string;
}

/** La journée du talent : son temps libre, et le créneau recherché dedans. */
export default function AvailabilityBar({ slot, freeFrom, freeUntil }: AvailabilityBarProps) {
  const hasLabel = toMinutes(slot.end) - toMinutes(slot.start) >= MIN_LABEL_MINUTES;
  return (
    <div className="grid gap-2 text-[13px]">
      <span className="font-medium">
        Libre {formatWeekday(slot.date)}, {formatTimeRange(freeFrom, freeUntil)}
      </span>
      <div aria-hidden="true">
        <div className="relative h-9 overflow-hidden rounded-[10px] bg-mist">
          <i className="absolute inset-y-0 bg-peach" style={position(freeFrom, freeUntil)} />
          <b
            className="absolute inset-y-1 grid place-items-center overflow-hidden rounded-[7px] bg-brand text-[11px] whitespace-nowrap text-white"
            style={position(slot.start, slot.end)}
          >
            {hasLabel && formatTimeRange(slot.start, slot.end)}
          </b>
        </div>
        <div className="relative mt-1 h-4 text-[11px] text-muted">
          {MARKS.map((mark) => (
            <span
              key={mark}
              className="absolute -translate-x-1/2"
              style={{ left: `${toPercent(mark)}%` }}
            >
              {formatTime(mark)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
