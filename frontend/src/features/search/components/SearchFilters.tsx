import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "../../../components/Button";
import Icon from "../../../components/Icon";
import { Input, Select } from "../../../components/Input";
import { formatTime, isoDateFromToday, toMinutes } from "../../../utils/date";
import type { SearchCriteria } from "../types";

type FormValues = Pick<SearchCriteria, "date" | "start" | "end" | "zone">;

interface SearchFiltersProps {
  initial: FormValues;
  zones: string[];
  onSearch: (values: FormValues) => void;
}

const HOURS = Array.from({ length: 18 }, (_, index) => `${String(index + 6).padStart(2, "0")}:00`);

/** Heures proposées, en gardant une valeur venue de l'adresse comme 10:30. */
function withCurrent(hours: string[], current: string): string[] {
  return hours.includes(current) ? hours : [...hours, current].sort();
}

export default function SearchFilters({ initial, zones, onSearch }: SearchFiltersProps) {
  const [values, setValues] = useState(initial);
  const { date, start, end, zone } = values;

  function changeStart(nextStart: string) {
    const isStillValid = toMinutes(end) > toMinutes(nextStart);
    const nextEnd = isStillValid ? end : (HOURS.find((hour) => hour > nextStart) ?? end);
    setValues({ ...values, start: nextStart, end: nextEnd });
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSearch(values);
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Créneau recherché"
      className="grid items-end gap-3.5 rounded-2xl bg-white p-[18px] text-ink shadow-lg shadow-ink/20 sm:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]"
    >
      <Input
        label="Date"
        type="date"
        required
        min={isoDateFromToday(0)}
        value={date}
        onChange={(event) => setValues({ ...values, date: event.target.value })}
      />
      <Select label="De" value={start} onChange={(event) => changeStart(event.target.value)}>
        {withCurrent(HOURS.slice(0, -1), start).map((hour) => (
          <option key={hour} value={hour}>
            {formatTime(hour)}
          </option>
        ))}
      </Select>
      <Select
        label="À"
        value={end}
        onChange={(event) => setValues({ ...values, end: event.target.value })}
      >
        {withCurrent(HOURS, end)
          .filter((hour) => hour > start)
          .map((hour) => (
            <option key={hour} value={hour}>
              {formatTime(hour)}
            </option>
          ))}
      </Select>
      <Select
        label="Quartier"
        value={zone}
        onChange={(event) => setValues({ ...values, zone: event.target.value })}
      >
        <option value="">Tous les quartiers</option>
        {(zone && !zones.includes(zone) ? [...zones, zone] : zones).map((name) => (
          <option key={name}>{name}</option>
        ))}
      </Select>
      <Button type="submit" className="sm:col-span-2 xl:col-span-1">
        <Icon name="search" className="size-[17px]" />
        Rechercher
      </Button>
    </form>
  );
}
