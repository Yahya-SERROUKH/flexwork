import { useState } from "react";
import { useParams } from "react-router-dom";
import { errorMessage } from "../../../api/client";
import { Button, ButtonLink } from "../../../components/Button";
import Card from "../../../components/Card";
import { EmptyState, ErrorMessage, Loading } from "../../../components/Feedback";
import { Input } from "../../../components/Input";
import { useQuery } from "../../../hooks/useQuery";
import { useToast } from "../../../hooks/useToast";
import { getMission, scanMissionPin } from "../api";

export default function PinMissionPage() {
  const { missionId="" } = useParams();
  const mission = useQuery(`mission:${missionId}`, (signal)=>getMission(missionId,signal));
  const [code,setCode]=useState(""); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  const toast=useToast();
  if(mission.error) return <ErrorMessage message={mission.error} onRetry={mission.reload}/>;
  if(!mission.data) return <Loading/>;
  if(mission.data.status==="terminee") return <EmptyState title="Mission terminée"><ButtonLink to={`/client/reservations/${missionId}/avis`}>Laisser un avis</ButtonLink></EmptyState>;
  if(!["attribuee","en_cours"].includes(mission.data.status)) return <EmptyState title="Cette mission ne peut pas être pointée"/>;
  const step=mission.data.status==="attribuee"?"debut":"fin";
  async function submit(event:React.FormEvent){event.preventDefault();setError("");setBusy(true);try{mission.setData(await scanMissionPin(missionId,code,step));setCode("");toast(step==="debut"?"Début validé":"Fin validée");}catch(e){setError(errorMessage(e));}finally{setBusy(false);}}
  return <><header><h1 className="text-3xl font-bold">Code PIN · {step==="debut"?"début":"fin"}</h1><p className="mt-2 text-muted">{mission.data.title} · {mission.data.mission_date}</p></header><Card className="max-w-xl"><p className="mb-4 text-muted">Le talent vous communique son code à usage unique pour cette étape.</p><form onSubmit={(e)=>void submit(e)} className="grid gap-4"><Input label="Code PIN" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e)=>setCode(e.target.value.replace(/\D/g,""))}/>{error&&<p role="alert" className="text-danger">{error}</p>}<Button type="submit" disabled={busy||code.length!==6}>{busy?"Validation…":"Valider le code"}</Button></form></Card></>;
}
