import { useState } from "react";
import Card from "../../../components/Card";
import { Button } from "../../../components/Button";
import { EmptyState, ErrorMessage, Loading } from "../../../components/Feedback";
import { errorMessage } from "../../../api/client";
import { useQuery } from "../../../hooks/useQuery";
import { decideBadge, listBadges } from "../api";

export default function AdminBadgesPage(){
  const query=useQuery("admin-badges",listBadges); const [busy,setBusy]=useState(""); const [error,setError]=useState("");
  async function decide(id:string,approved:boolean){setBusy(id);setError("");try{await decideBadge(id,approved);query.reload();}catch(e){setError(errorMessage(e));}finally{setBusy("");}}
  if(query.error)return <ErrorMessage message={query.error} onRetry={query.reload}/>; if(!query.data)return <Loading/>;
  return <><header><h1 className="text-4xl font-bold">Demandes de badge</h1><p className="mt-2 text-muted">Vérifiez la preuve avant d’accorder une vérification.</p></header>{error&&<p role="alert" className="text-danger">{error}</p>}
    {query.data.length===0?<EmptyState title="Aucune demande en attente"/>:query.data.map((item)=><Card key={item.id} className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-lg font-bold">{item.name}</h2><p className="text-sm text-muted">{item.role} · {item.email} · badge : {item.type}</p><p className="mt-1 text-sm text-muted">Demandé le {new Date(item.requested_at).toLocaleDateString("fr-FR")}</p>{item.proof_url&&<a className="mt-2 inline-block text-sm font-semibold text-brand underline" href={item.proof_url} target="_blank" rel="noreferrer">Ouvrir le justificatif</a>}</div><div className="flex gap-2"><Button disabled={Boolean(busy)} onClick={()=>void decide(item.id,true)}>Valider</Button><Button variant="outline" disabled={Boolean(busy)} onClick={()=>void decide(item.id,false)}>Refuser</Button></div></Card>)}
  </>;
}
