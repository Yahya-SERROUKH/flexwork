import { useState } from "react";
import Card from "../../../components/Card";
import { Button } from "../../../components/Button";
import { ErrorMessage, Loading, EmptyState } from "../../../components/Feedback";
import { errorMessage } from "../../../api/client";
import { useQuery } from "../../../hooks/useQuery";
import { createOwnSlot, listOwnSlots, removeOwnSlot } from "../api";

const days = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
export default function TalentAgendaPage() {
  const query = useQuery("talent-slots", listOwnSlots);
  const [day, setDay] = useState(0); const [category, setCategory] = useState("Service en salle");
  const [rate, setRate] = useState("75"); const [start, setStart] = useState("09:00"); const [end, setEnd] = useState("17:00");
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  if (query.error) return <ErrorMessage message={query.error} onRetry={query.reload} />;
  if (!query.data) return <Loading />;
  async function add(event: React.FormEvent) { event.preventDefault(); setError(""); setBusy(true); try { await createOwnSlot({day_of_week: day, category, hourly_rate: Number(rate), start_time: start, end_time: end}); query.reload(); } catch(e) { setError(errorMessage(e)); } finally { setBusy(false); } }
  async function remove(id: string) { try { await removeOwnSlot(id); query.reload(); } catch(e) { setError(errorMessage(e)); } }
  const field = "mt-1 min-h-11 w-full rounded-xl border border-line-strong bg-white px-3";
  return <><header><h1 className="text-3xl font-bold">Vos disponibilités</h1><p className="mt-2 text-muted">Ajoutez vos créneaux récurrents. Les missions acceptées retirent automatiquement leurs heures de la recherche.</p></header>
    <Card><h2 className="mb-4 text-xl font-bold">Ajouter un créneau hebdomadaire</h2><form onSubmit={(e) => void add(e)} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
      <label className="text-sm">Jour<select className={field} value={day} onChange={(e) => setDay(Number(e.target.value))}>{days.map((d,i)=><option key={d} value={i}>{d}</option>)}</select></label>
      <label className="text-sm">Compétence<input className={field} required maxLength={100} value={category} onChange={(e) => setCategory(e.target.value)} /></label>
      <label className="text-sm">Tarif (DH/h)<input className={field} type="number" min="1" step="0.5" required value={rate} onChange={(e) => setRate(e.target.value)} /></label>
      <div className="grid grid-cols-2 gap-3"><label className="text-sm">De<input className={field} type="time" required value={start} onChange={(e) => setStart(e.target.value)} /></label><label className="text-sm">À<input className={field} type="time" required value={end} onChange={(e) => setEnd(e.target.value)} /></label></div>
      <Button type="submit" disabled={busy}>Ajouter</Button>
    </form>{error && <p role="alert" className="mt-3 text-danger">{error}</p>}</Card>
    <Card><h2 className="mb-3 text-xl font-bold">Créneaux publiés</h2>{query.data.length === 0 ? <EmptyState title="Aucun créneau pour le moment" /> : <div className="grid gap-2">{query.data.map((slot) => <div key={slot.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-canvas p-3"><p><b>{days[slot.day]}</b> · {slot.start.slice(0,5)}–{slot.end.slice(0,5)} · {slot.category} · {slot.hourlyRate} DH/h</p><Button variant="outline" onClick={() => void remove(slot.id)}>Supprimer</Button></div>)}</div>}</Card>
  </>;
}
