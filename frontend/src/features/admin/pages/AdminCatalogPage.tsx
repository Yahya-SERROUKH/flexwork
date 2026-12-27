import { useState } from "react";
import Card from "../../../components/Card";
import { Button } from "../../../components/Button";
import { ErrorMessage, Loading } from "../../../components/Feedback";
import { errorMessage } from "../../../api/client";
import { useQuery } from "../../../hooks/useQuery";
import { createSkill, deleteSkill, getCatalog } from "../api";

export default function AdminCatalogPage(){
  const query=useQuery("admin-catalog",getCatalog); const [name,setName]=useState(""); const [category,setCategory]=useState(""); const [description,setDescription]=useState(""); const [error,setError]=useState(""); const [busy,setBusy]=useState("");
  if(query.error)return <ErrorMessage message={query.error} onRetry={query.reload}/>; if(!query.data)return <Loading/>;
  async function add(event:React.FormEvent){event.preventDefault();setError("");setBusy("add");try{await createSkill({name,category,description:description||null});setName("");setDescription("");query.reload();}catch(e){setError(errorMessage(e));}finally{setBusy("");}}
  async function remove(id:string){setBusy(id);setError("");try{await deleteSkill(id);query.reload();}catch(e){setError(errorMessage(e));}finally{setBusy("");}}
  return <><header><h1 className="text-4xl font-bold">Compétences et zones</h1><p className="mt-2 text-muted">Gérez le catalogue partagé par les talents et les clients.</p></header>{error&&<p role="alert" className="text-danger">{error}</p>}
    <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]"><Card><h2 className="text-xl font-bold">Compétences</h2><div className="mt-3 grid gap-2">{query.data.skills.map((skill)=><div key={skill.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-canvas p-3"><div><b>{skill.name}</b><p className="text-sm text-muted">{skill.category}{skill.description?` · ${skill.description}`:""}</p></div><Button variant="outline" disabled={Boolean(busy)} onClick={()=>void remove(skill.id)}>Retirer</Button></div>)}</div><form onSubmit={(e)=>void add(e)} className="mt-5 grid gap-3 border-t border-line pt-4 sm:grid-cols-2"><h3 className="font-bold sm:col-span-2">Ajouter une compétence</h3><label className="text-sm">Nom<input className="mt-1 min-h-11 w-full rounded-xl border border-line-strong px-3" required minLength={2} maxLength={150} value={name} onChange={(e)=>setName(e.target.value)} /></label><label className="text-sm">Catégorie<input className="mt-1 min-h-11 w-full rounded-xl border border-line-strong px-3" required minLength={2} maxLength={100} value={category} onChange={(e)=>setCategory(e.target.value)} /></label><label className="text-sm sm:col-span-2">Description<textarea className="mt-1 min-h-20 w-full rounded-xl border border-line-strong p-3" maxLength={2000} value={description} onChange={(e)=>setDescription(e.target.value)} /></label><Button type="submit" disabled={Boolean(busy)} className="justify-self-start">Ajouter</Button></form></Card>
      <Card tone="cream"><h2 className="text-xl font-bold">Zones utilisées</h2><p className="mt-1 text-sm text-muted">Valeurs actuellement saisies dans les profils talents et clients.</p><div className="mt-4 flex flex-wrap gap-2">{query.data.zones.length?query.data.zones.map((zone)=><span key={zone} className="rounded-full bg-white px-3 py-2 text-sm">{zone}</span>):<span className="text-muted">Aucune zone renseignée.</span>}</div></Card>
    </div>
  </>;
}
