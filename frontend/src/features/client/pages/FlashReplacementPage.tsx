import { useState } from "react";
import Card from "../../../components/Card";
import { Button } from "../../../components/Button";
import { ErrorMessage, Loading } from "../../../components/Feedback";
import { errorMessage } from "../../../api/client";
import { useQuery } from "../../../hooks/useQuery";
import { getSearchOptions } from "../../search/api";
import { publishOpenMission } from "../api";
import type { WorkMode } from "../../../types";

function dateToday() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
export default function FlashReplacementPage() {
  const options = useQuery("search-options", getSearchOptions);
  const [skill, setSkill] = useState(""); const [title, setTitle] = useState("");
  const [description, setDescription] = useState(""); const [mode, setMode] = useState<WorkMode>("presentiel");
  const [location, setLocation] = useState(""); const [start, setStart] = useState("18:00"); const [end, setEnd] = useState("21:00");
  const [rate, setRate] = useState("90"); const [result, setResult] = useState<{estimated_amount:number;notified:number}|null>(null);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  if (options.error) return <ErrorMessage message={options.error} onRetry={options.reload} />;
  if (!options.data) return <Loading />;
  const field = "mt-1 min-h-11 w-full rounded-xl border border-line-strong bg-white px-3";
  async function submit(event: React.FormEvent) { event.preventDefault(); setBusy(true); setError(""); setResult(null); try { const data = await publishOpenMission({skill_id:skill,title,description,work_mode:mode,location_or_link:location,mission_date:dateToday(),start_time:start,end_time:end,hourly_rate:Number(rate),is_flash:true}); setResult(data); } catch(e) { setError(errorMessage(e)); } finally { setBusy(false); } }
  return <><header><h1 className="text-3xl font-bold">Remplacement Flash</h1><p className="mt-2 text-muted">Publiez un besoin pour aujourd’hui. Seuls les talents compatibles ayant activé les alertes Flash sont notifiés.</p></header>
    <Card className="max-w-3xl"><form onSubmit={(e)=>void submit(e)} className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-semibold">Compétence<select className={field} required value={skill} onChange={(e)=>setSkill(e.target.value)}><option value="">Choisir…</option>{options.data.skills.map((s)=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label className="text-sm font-semibold">Titre<input className={field} required minLength={3} maxLength={120} value={title} onChange={(e)=>setTitle(e.target.value)} placeholder="Ex. Renfort en caisse" /></label>
      <label className="text-sm font-semibold">Mode<select className={field} value={mode} onChange={(e)=>setMode(e.target.value as WorkMode)}><option value="presentiel">Sur place</option><option value="distance">À distance</option></select></label>
      <label className="text-sm font-semibold">Lieu ou lien<input className={field} required value={location} onChange={(e)=>setLocation(e.target.value)} /></label>
      <label className="text-sm font-semibold">Début<input className={field} type="time" required value={start} onChange={(e)=>setStart(e.target.value)} /></label>
      <label className="text-sm font-semibold">Fin<input className={field} type="time" required value={end} onChange={(e)=>setEnd(e.target.value)} /></label>
      <label className="text-sm font-semibold">Tarif horaire (DH)<input className={field} type="number" required min="1" max="10000" value={rate} onChange={(e)=>setRate(e.target.value)} /></label>
      <label className="text-sm font-semibold sm:col-span-2">Description<textarea className={`${field} min-h-24 py-3 font-normal`} required minLength={10} maxLength={1000} value={description} onChange={(e)=>setDescription(e.target.value)} /></label>
      {error && <p role="alert" className="sm:col-span-2 text-danger">{error}</p>}{result && <p role="status" className="sm:col-span-2 rounded-xl bg-emerald-50 p-3 text-emerald-800">Mission publiée : {result.estimated_amount} DH estimés. {result.notified} talent(s) compatible(s) alerté(s).</p>}
      <Button type="submit" disabled={busy || !skill} className="sm:col-span-2">{busy ? "Publication…" : "Alerter les talents libres"}</Button>
    </form></Card>
  </>;
}
