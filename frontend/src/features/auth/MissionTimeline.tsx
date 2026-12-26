import { useRef, type PointerEvent } from "react";

interface TimelineProps {
  talents: { id: string; name: string; startHour: number; endHour: number }[];
  start: number;
  end: number;
  onChange: (start: string, end: string) => void;
}

function clock(minutes: number) {
  return [Math.floor(minutes / 60), minutes % 60].map(value => String(value).padStart(2, "0")).join(":");
}

type Gesture = "draw" | "move" | "start" | "end";

export function MissionTimeline({ talents, start, end, onChange }: TimelineProps) {
  const drag = useRef<{ mode: Gesture; anchor: number; start: number; end: number; pointer: number } | null>(null);
  const selected = Number.isFinite(start) && Number.isFinite(end) && end > start;
  const first = Math.min(selected ? Math.floor(start / 60) * 60 : 360, 360, ...talents.map(t => Math.floor(t.startHour) * 60));
  const last = Math.min(1439, Math.max(1320, selected ? Math.ceil(end / 60) * 60 : 0, ...talents.map(t => Math.ceil(t.endHour) * 60)));
  const percent = (minute: number) => (minute - first) * 100 / (last - first);
  const range = (a: number, b: number) => ({ left: percent(a) + "%", width: (percent(b) - percent(a)) + "%" });
  function minuteAt(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return Math.min(last, Math.max(first, 15 * Math.round((first + (event.clientX - rect.left) / rect.width * (last - first)) / 15)));
  }
  function update(event: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current;
    if (!gesture || gesture.pointer !== event.pointerId) return;
    const minute = minuteAt(event);
    let a = gesture.start;
    let b = gesture.end;
    if (gesture.mode === "draw") {
      a = Math.min(gesture.anchor, minute, last - 15);
      b = Math.max(gesture.anchor, minute, a + 15);
    } else if (gesture.mode === "move") {
      const duration = b - a;
      a = Math.min(last - duration, Math.max(first, a + minute - gesture.anchor));
      b = a + duration;
    } else if (gesture.mode === "start") {
      a = Math.min(b - 1, minute);
    } else {
      b = Math.max(a + 1, minute);
    }
    onChange(clock(a), clock(b));
  }

  return <div className="my-5 rounded-2xl bg-[#192957] p-4 text-white sm:p-6">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h3 className="text-xl font-bold">Tracez votre mission</h3>
      <strong className="font-mono text-orange-200">{selected ? clock(start) + " — " + clock(end) : "Toute la journée"}</strong>
    </div>
    <p className="mt-1 text-sm text-blue-100">Glissez sur la piste pour dessiner un créneau. Déplacez-le ou tirez ses bords pour l’ajuster.</p>
    <div className="mt-5 flex justify-between font-mono text-xs text-blue-100">
      {[0, 1, 2, 3, 4].map(tick => <span key={tick}>{clock(Math.round(first + tick * (last - first) / 4))}</span>)}
    </div>
    <div className="mission-track mt-2" onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0) return;
      const mode = (event.target as HTMLElement).closest<HTMLElement>("[data-gesture]")?.dataset.gesture as Gesture | undefined;
      drag.current = { mode: mode ?? "draw", anchor: minuteAt(event), start, end, pointer: event.pointerId };
      event.currentTarget.setPointerCapture(event.pointerId);
      if (!mode) update(event);
    }} onPointerMove={update} onLostPointerCapture={() => { drag.current = null; }}>
      {selected && <div data-gesture="move" className="mission-range" style={range(start, end)}>
        <span data-gesture="start" className="mission-grip" /><span data-gesture="end" className="mission-grip right-0" />
      </div>}
    </div>
    <div className="mt-4 space-y-2">
      {talents.map(talent => {
        const a = Math.round(talent.startHour * 60);
        const b = Math.round(talent.endHour * 60);
        const fits = !selected || (a <= start && b >= end);
        return <div key={talent.id}>
          <div className="flex justify-between text-xs"><span>{talent.name}</span><span>{clock(a)} – {clock(b)}{selected && fits ? " ✓" : ""}</span></div>
          <div className="relative mt-1 h-2 rounded-full bg-white/10">
            <span style={range(a, b)} className={'absolute inset-y-0 rounded-full transition-colors ' + (fits ? 'bg-teal-300' : 'bg-slate-400')} />
          </div>
        </div>;
      })}
      {!talents.length && <p className="text-sm text-blue-100">Aucun profil pour ce jour et ce métier.</p>}
    </div>
  </div>;
}
