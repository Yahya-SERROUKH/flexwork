import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import Card from "../../../components/Card";
import { Button } from "../../../components/Button";
import { ErrorMessage, Loading } from "../../../components/Feedback";
import { errorMessage } from "../../../api/client";
import { useQuery } from "../../../hooks/useQuery";
import { listAccounts, listReports, resolveReport, setAccountActive } from "../api";
import type { AdminAccountFilter } from "../types";

const filters:[AdminAccountFilter,string][]=[["tous","Tous"],["actifs","Actifs"],["signales","Signalés"],["suspendus","Suspendus"]];
export default function AdminAccountsPage(){
  const [params,setParams]=useSearchParams(); const [search,setSearch]=useState(""); const state=(params.get("vue") as AdminAccountFilter)||"tous";
  const accounts=useQuery(`admin-accounts:${search}:${state}`,signal=>listAccounts(search,state,signal));
  const reports=useQuery("admin-reports",listReports); const [error,setError]=useState(""); const [busy,setBusy]=useState("");
  async function toggle(id:string,active:boolean){setBusy(id);setError("");try{await setAccountActive(id,active);accounts.reload();}catch(e){setError(errorMessage(e));}finally{setBusy("");}}
  async function closeReport(id:string){setBusy(id);setError("");try{await resolveReport(id,"");reports.reload();accounts.reload();}catch(e){setError(errorMessage(e));}finally{setBusy("");}}
  if(accounts.error||reports.error)return <ErrorMessage message={accounts.error??reports.error??"Erreur"} onRetry={()=>{accounts.reload();reports.reload();}}/>;
  if(!accounts.data||!reports.data)return <Loading/>;
  return <><header><h1 className="text-4xl font-bold">Comptes</h1><p className="mt-2 text-muted">Consultez les comptes, traitez les signalements et suspendez un compte si nécessaire.</p></header>
    {error&&<p role="alert" className="text-danger">{error}</p>}
    <Card><div className="flex flex-wrap gap-2">{filters.map(([value,label])=><button key={value} type="button" onClick={()=>setParams(value==="tous"?{}:{vue:value})} aria-pressed={state===value} className={`min-h-10 rounded-full px-4 text-sm ${state===value?"bg-brand font-bold text-white":"bg-mist text-ink"}`}>{label}</button>)}</div><label className="mt-4 block text-sm font-semibold">Rechercher un compte<input className="mt-1 min-h-11 w-full rounded-xl border border-line-strong px-3 font-normal sm:max-w-lg" value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Nom ou e-mail" /></label>
      {accounts.data.length===0?<p className="mt-4 text-muted">Aucun compte ne correspond.</p>:<div className="mt-4">{accounts.data.map((item)=><div key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3"><div><b>{item.name}</b><p className="text-sm text-muted">{item.role} · {item.email}</p>{item.pending_reports>0&&<span className="mt-1 inline-block rounded-full bg-danger-soft px-2 py-1 text-xs text-danger">{item.pending_reports} signalement(s)</span>}</div><Button variant="outline" disabled={Boolean(busy)} onClick={()=>void toggle(item.id,!item.active)}>{item.active?"Suspendre":"Réactiver"}</Button></div>)}</div>}
    </Card>
    <Card><h2 className="text-2xl font-bold">Signalements en attente</h2>{reports.data.length===0?<p className="mt-3 text-muted">Aucun signalement à traiter.</p>:reports.data.map((report)=><div key={report.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-4"><div><b>{report.reported_user}</b><p className="text-sm text-muted">Signalé par {report.reporter} · {new Date(report.created_at).toLocaleDateString("fr-FR")}</p><p className="mt-1">{report.reason}</p></div><Button variant="outline" disabled={Boolean(busy)} onClick={()=>void closeReport(report.id)}>Classer comme traité</Button></div>)}</Card>
  </>;
}
