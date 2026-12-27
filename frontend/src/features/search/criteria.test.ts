import { expect, it } from "vitest";
import { isoDateFromToday } from "../../utils/date";
import { readCriteria, readSlot, writeCriteria } from "./criteria";

it("propose demain de 10h à 14h par défaut", () => {
  const criteria = readCriteria(new URLSearchParams());
  expect(criteria).toMatchObject({ date: isoDateFromToday(1), start: "10:00", end: "14:00" });
});

it("retrouve une recherche écrite dans l'adresse", () => {
  const criteria = {
    date: "2030-01-15",
    start: "09:30",
    end: "12:00",
    skillId: "s1",
    mode: "distance",
    zone: "Maârif",
    maxRate: "90",
    sort: "tarif",
    name: "Omar",
  } as const;
  expect(readCriteria(writeCriteria(criteria))).toEqual(criteria);
});

it.each([
  "date=2030-02-31&de=10:00&a=12:00",
  "date=demain&de=10:00&a=12:00",
  "date=2030-01-15&de=14:00&a=12:00",
  "date=2030-01-15&de=25:00&a=26:00",
  "date=2030-01-15",
])("ignore un créneau invalide : %s", (query) => {
  expect(readSlot(new URLSearchParams(query))).toBeNull();
});
