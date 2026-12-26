import { useEffect, useState, type FormEvent } from "react";
import { request, type Role } from "./api";
import { ZONES } from "./constants";

export const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
export interface Slot {
  id: string; name: string; category: string; zone: string | null; hourlyRate: string | null;
  day: number; start: string; end: string;
}
interface Mission {
  id: string; title: string; description: string; zone: string; date: string | null;
  start: string | null; end: string | null; rate: string; amount: string; applied: boolean; applicants: string[];
}

export function WorkPanel({ role }: { role: Role }) {
  const talent = role === "talent";
  const [slots, setSlots] = useState<Slot[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [editing, setEditing] = useState<Slot | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const [offers, availability] = await Promise.all([
      request<Mission[]>("/missions"),
      talent ? request<Slot[]>("/talents/me/availability") : Promise.resolve([]),
    ]);
    setMissions(offers);
    setSlots(availability);
  }

  useEffect(() => {
    void refresh().catch(error => setMessage(error.message));
  }, [role]); // eslint-disable-line react-hooks/exhaustive-deps

  async function mutate(path: string, method: string, success: string, data?: object) {
    setBusy(true);
    setMessage("");
    try {
      await request(path, { method, body: data ? JSON.stringify(data) : undefined });
      setEditing(null);
      await refresh();
      setMessage(success);
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Opération impossible.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const ok = talent
      ? await mutate("/talents/me/availability" + (editing ? "/" + editing.id : ""), editing ? "PUT" : "POST",
          "Créneau enregistré.", { ...fields, day_of_week: Number(fields.day_of_week) })
      : await mutate("/missions", "POST", "Mission publiée.", fields);
    if (ok) form.reset();
  }

  return <section className="work-panel">
    <h2 id={talent ? "disponibilites" : "publier"}>{talent ? "Mes disponibilités hebdomadaires" : "Publier une mission"}</h2>
    <form onSubmit={submit} key={editing?.id ?? "new"}>
      {talent ? <>
        <label>Jour<select name="day_of_week" defaultValue={editing?.day ?? 0}>{DAYS.map((day, i) => <option key={day} value={i}>{day}</option>)}</select></label>
        <label>Métier<input name="category" required maxLength={100} defaultValue={editing?.category} /></label>
      </> : <>
        <label>Intitulé de la mission<input name="title" required maxLength={255} /></label>
        <label>Description<textarea name="description" required maxLength={4000} /></label>
        <label>Date<input type="date" name="scheduled_date" required /></label>
        <label>Zone<select name="zone">{ZONES.map(zone => <option key={zone}>{zone}</option>)}</select></label>
      </>}
      <div className="grid grid-cols-2 gap-3">
        <label>Début<input type="time" name="start_time" required defaultValue={editing?.start ?? "09:00"} /></label>
        <label>Fin<input type="time" name="end_time" required defaultValue={editing?.end ?? "12:00"} /></label>
      </div>
      <label>Tarif horaire (DH)<input type="number" min=".01" step=".01" name="hourly_rate" required defaultValue={editing?.hourlyRate ?? ""} /></label>
      <button disabled={busy}>{talent ? "Enregistrer le créneau" : "Publier la mission"}</button>
      {editing && <button type="button" onClick={() => setEditing(null)}>Annuler</button>}
    </form>
    <p role="status">{message}</p>
    {slots.map(slot => <article key={slot.id}>
      <strong>{DAYS[slot.day]} · {slot.start} – {slot.end}</strong><p>{slot.category} · {slot.hourlyRate} DH/h</p>
      <button disabled={busy} onClick={() => setEditing(slot)}>Modifier</button>{" "}
      <button disabled={busy} onClick={() => mutate("/talents/me/availability/" + slot.id, "DELETE", "Créneau supprimé.")}>Supprimer</button>
    </article>)}
    <h2 id="missions">{talent ? "Missions ouvertes" : "Mes missions et candidatures"}</h2>
    {!missions.length && <p>Aucune mission à afficher.</p>}
    {missions.map(m => <article key={m.id}>
      <h3 className="font-bold">{m.title}</h3><p>{m.description}</p>
      <p>{m.date} · {m.start?.slice(0,5)} – {m.end?.slice(0,5)} · {m.zone}</p>
      <p>{m.rate} DH/h · {m.amount} DH estimés</p>
      {talent ? <button disabled={busy || m.applied} onClick={() => mutate("/missions/" + m.id + "/applications", "POST", "Candidature envoyée.")}>
        {m.applied ? "Candidature envoyée" : "Postuler"}
      </button> : <p>Candidatures · {m.applicants.join(", ") || "Aucune"}</p>}
    </article>)}
  </section>;
}
