import Card from "../../../components/Card";
import { ErrorMessage, Loading } from "../../../components/Feedback";
import { useQuery } from "../../../hooks/useQuery";
import { getOverview } from "../api";

export default function AdminActivityPage(){
  const query=useQuery("admin-overview",getOverview);
  if(query.error)return <ErrorMessage message={query.error} onRetry={query.reload}/>;
  if(!query.data)return <Loading/>;
  const data=query.data; const max=Math.max(1,...data.weeks.map((x)=>x.count));
  const metrics=[[data.total_users,"Utilisateurs"],[data.talents,"Talents"],[data.clients,"Clients"],[data.missions_total,"Missions"]] as const;
  return <><header><h1 className="text-4xl font-bold">Activité</h1><p className="mt-2 text-muted">Vue d’ensemble de la plateforme et des tâches à traiter.</p></header>
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{metrics.map(([value,label])=><Card key={label}><p className="text-3xl font-bold">{value.toLocaleString("fr-FR")}</p><p className="text-sm text-muted">{label}</p></Card>)}</section>
    <section className="grid gap-4 lg:grid-cols-2"><Card><h2 className="text-xl font-bold">Missions créées sur les huit dernières semaines</h2><div className="mt-6 flex h-56 items-end gap-2 border-b border-line pb-2">{data.weeks.map((item)=><div key={item.week} className="flex h-full flex-1 flex-col items-center justify-end gap-2"><span className="text-xs">{item.count}</span><div className="w-full max-w-10 rounded-t-lg bg-brand" style={{height:`${Math.max(4,item.count/max*100)}%`}}/><span className="text-xs text-muted">{item.week}</span></div>)}</div></Card>
      <Card><h2 className="text-xl font-bold">À traiter</h2><div className="mt-4 grid gap-3"><a href="/admin/badges" className="flex justify-between rounded-xl bg-canvas p-4"><span>Demandes de badge</span><b>{data.badge_queue}</b></a><a href="/admin/comptes?vue=signales" className="flex justify-between rounded-xl bg-canvas p-4"><span>Signalements en attente</span><b>{data.report_queue}</b></a><div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-canvas p-4"><b>{data.acceptance_rate}%</b><p className="text-sm text-muted">Candidatures retenues</p></div><div className="rounded-xl bg-canvas p-4"><b>{data.cancellation_rate}%</b><p className="text-sm text-muted">Missions annulées</p></div></div></div></Card>
    </section><Card><h2 className="text-xl font-bold">Compétences les plus demandées</h2>{data.top_skills.length===0?<p className="mt-3 text-muted">Pas encore de demandes de mission.</p>:<div className="mt-4 grid gap-3">{data.top_skills.map((skill)=>{const maxCount=Math.max(1,...data.top_skills.map((x)=>x.count));return <div key={skill.name}><div className="mb-1 flex justify-between text-sm"><span>{skill.name}</span><b>{skill.count}</b></div><div className="h-2 rounded-full bg-mist"><div className="h-2 rounded-full bg-brand" style={{width:`${skill.count/maxCount*100}%`}}/></div></div>})}</div>}</Card>
  </>;
}
