import { useState } from "react";
import Card from "../../../components/Card";
import { Button } from "../../../components/Button";
import { ErrorMessage, Loading, EmptyState } from "../../../components/Feedback";
import { errorMessage } from "../../../api/client";
import { useQuery } from "../../../hooks/useQuery";
import { applyToMission, listOpenTalentMissions, listTalentMissions, respondToProposal, reviewClient } from "../api";

const statusLabel: Record<string, string> = { proposee: "Proposée", attribuee: "Acceptée", en_cours: "En cours", terminee: "Terminée", refusee: "Refusée", annulee: "Annulée" };

export default function TalentMissionsPage() {
  const query = useQuery("talent-missions", listTalentMissions);
  const open = useQuery("talent-open-missions", listOpenTalentMissions);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function answer(id: string, accepted: boolean) {
    setBusy(id); setError(null);
    try { await respondToProposal(id, accepted); query.reload(); }
    catch (e) { setError(errorMessage(e)); }
    finally { setBusy(null); }
  }
  if (query.error || open.error) return <ErrorMessage message={query.error ?? open.error ?? "Erreur de chargement"} onRetry={() => { query.reload(); open.reload(); }} />;
  if (!query.data || !open.data) return <Loading />;
  async function apply(id: string) {
    setBusy(id); setError("");
    try { await applyToMission(id, null); open.reload(); }
    catch(e) { setError(errorMessage(e)); }
    finally { setBusy(null); }
  }
  return <><header><h1 className="text-3xl font-bold">Vos missions</h1><p className="mt-1 text-muted">Consultez vos propositions et vos engagements.</p></header>
    {error && <p role="alert" className="rounded-xl bg-danger-soft p-3 text-danger">{error}</p>}
    <h2 className="pt-3 text-2xl font-bold">Missions qui correspondent à votre profil</h2>
    {open.data.length === 0 ? <EmptyState title="Aucune mission ouverte compatible pour le moment" /> : open.data.map((mission) => <Card key={mission.id} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center"><div><h3 className="text-lg font-bold">{mission.title}</h3><p className="text-sm text-muted">{mission.client_name} · {mission.mission_date} · {mission.start_time.slice(0,5)}–{mission.end_time.slice(0,5)}</p><p className="mt-1">{mission.description}</p><p className="mt-1 font-semibold">{mission.estimated_amount} DH · {mission.hourly_rate} DH/h</p></div>{mission.application_status ? <span className="rounded-full bg-mist px-3 py-2 text-sm">Candidature {mission.application_status}</span> : <Button disabled={busy === mission.id} onClick={() => void apply(mission.id)}>Proposer ma candidature</Button>}</Card>)}
    <h2 className="pt-3 text-2xl font-bold">Vos propositions et engagements</h2>
    {query.data.length === 0 ? <EmptyState title="Vous n’avez pas encore de proposition directe" /> : query.data.map((mission) => <Card key={mission.id} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
      <div><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-bold">{mission.title}</h2><span className="rounded-full bg-mist px-3 py-1 text-xs font-semibold">{statusLabel[mission.status] ?? mission.status}</span>{mission.is_flash && <span className="rounded-full bg-peach-soft px-3 py-1 text-xs font-semibold">Flash</span>}</div><p className="mt-1 text-sm text-muted">{mission.client_name} · {mission.mission_date} · {mission.start_time.slice(0,5)}–{mission.end_time.slice(0,5)} · {mission.work_mode}</p><p className="mt-1 text-sm">{mission.description}</p><p className="mt-1 font-semibold">{mission.estimated_amount} DH · {mission.hourly_rate} DH/h</p>{mission.qr_token && mission.status === "attribuee" && <p className="mt-3 rounded-xl bg-cream p-3 text-sm">Présentez ce code au client pour le pointage : <b className="block select-all text-lg tracking-widest">{mission.qr_token}</b></p>}{mission.pin_code_in && mission.status === "attribuee" && <p className="mt-3 rounded-xl bg-cream p-3 text-sm">Code PIN du début à transmettre au client : <b className="select-all">{mission.pin_code_in}</b></p>}{mission.pin_code_out && mission.status === "en_cours" && <p className="mt-3 rounded-xl bg-cream p-3 text-sm">Code PIN de fin à transmettre au client : <b className="select-all">{mission.pin_code_out}</b></p>}</div>
      {mission.status === "proposee" && <div className="flex gap-2"><Button disabled={busy === mission.id} onClick={() => void answer(mission.id, true)}>Accepter</Button><Button variant="outline" disabled={busy === mission.id} onClick={() => void answer(mission.id, false)}>Refuser</Button></div>}
      {mission.status === "terminee" && !mission.has_review && <TalentReviewForm missionId={mission.id} onDone={query.reload} />}
    </Card>)}
  </>;
}

function TalentReviewForm({missionId,onDone}:{missionId:string;onDone:()=>void}) {
  const [rating,setRating]=useState(5); const [comment,setComment]=useState(""); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  async function submit(event:React.FormEvent){event.preventDefault();setBusy(true);setError("");try{await reviewClient(missionId,rating,comment);onDone();}catch(e){setError(errorMessage(e));}finally{setBusy(false);}}
  return <form onSubmit={(e)=>void submit(e)} className="mt-3 grid gap-2 rounded-xl bg-canvas p-3 sm:max-w-xl"><b>Évaluer le client</b><label className="text-sm">Note<select className="ml-2 rounded-lg border border-line-strong bg-white p-2" value={rating} onChange={(e)=>setRating(Number(e.target.value))}>{[5,4,3,2,1].map((value)=><option key={value} value={value}>{value}/5</option>)}</select></label><textarea className="rounded-xl border border-line-strong bg-white p-3" maxLength={1000} placeholder="Votre commentaire (facultatif)" value={comment} onChange={(e)=>setComment(e.target.value)} />{error&&<p role="alert" className="text-danger">{error}</p>}<Button type="submit" disabled={busy} className="justify-self-start">{busy?"Publication…":"Publier l’avis"}</Button></form>;
}
