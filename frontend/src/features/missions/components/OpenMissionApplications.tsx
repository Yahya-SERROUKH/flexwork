import { useState } from "react";
import { errorMessage } from "../../../api/client";
import { Button } from "../../../components/Button";
import Card from "../../../components/Card";
import { EmptyState, ErrorMessage, Loading } from "../../../components/Feedback";
import { useQuery } from "../../../hooks/useQuery";
import { listApplications, listMissions, selectApplicant } from "../api";
import type { Mission } from "../types";

export default function OpenMissionApplications() {
  const missions = useQuery("client-open-missions", (signal) => listMissions({statuses:["ouverte"]}, signal));
  const [selected, setSelected] = useState<Mission | null>(null);
  const [busy, setBusy] = useState(""); const [error, setError] = useState("");
  const applications = useQuery(selected?.id ?? "no-open-mission-selected", (signal) => selected ? listApplications(selected.id, signal) : Promise.resolve([]));
  if (missions.error) return <ErrorMessage message={missions.error} onRetry={missions.reload} />;
  if (!missions.data) return <Loading />;
  async function choose(talentId: string) {
    if (!selected) return;
    setBusy(talentId); setError("");
    try { await selectApplicant(selected.id, talentId); setSelected(null); missions.reload(); }
    catch(e) { setError(errorMessage(e)); }
    finally { setBusy(""); }
  }
  return <Card><h2 className="text-xl font-bold">Missions publiées et candidatures</h2>
    {missions.data.items.length === 0 ? <p className="mt-3 text-muted">Aucune mission ouverte.</p> : <div className="mt-3 grid gap-2">{missions.data.items.map((mission) => <div key={mission.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3"><div><b>{mission.title}</b><p className="text-sm text-muted">{mission.mission_date} · {mission.start_time.slice(0,5)}–{mission.end_time.slice(0,5)} · {mission.estimated_amount} DH</p></div><Button variant="outline" onClick={() => setSelected(mission)}>{selected?.id === mission.id ? "Candidatures affichées" : "Voir les candidatures"}</Button></div>)}</div>}
    {selected && <section className="mt-4 rounded-2xl bg-canvas p-4"><h3 className="font-bold">Candidatures · {selected.title}</h3>{error && <p role="alert" className="mt-2 text-danger">{error}</p>}{applications.error ? <p role="alert" className="mt-2 text-danger">{applications.error}</p> : !applications.data ? <Loading /> : applications.data.filter((a)=>a.status==="envoyee").length===0 ? <EmptyState title="Aucune candidature reçue" /> : applications.data.filter((a)=>a.status==="envoyee").map((app)=><div key={app.talent_id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3"><div><b>{app.first_name} {app.last_name}</b><p className="text-sm text-muted">{app.zone ?? "Zone non renseignée"} · Fiabilité {Number(app.reliability_score).toFixed(1)}/5</p>{app.message && <p className="mt-1 text-sm">{app.message}</p>}</div><Button disabled={Boolean(busy)} onClick={()=>void choose(app.talent_id)}>{busy===app.talent_id?"Attribution…":"Choisir ce talent"}</Button></div>)}</section>}
  </Card>;
}
