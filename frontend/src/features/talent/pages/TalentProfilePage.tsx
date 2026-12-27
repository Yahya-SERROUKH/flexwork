import { useEffect, useState } from "react";
import Card from "../../../components/Card";
import { Button } from "../../../components/Button";
import { ErrorMessage, Loading } from "../../../components/Feedback";
import { errorMessage } from "../../../api/client";
import { useQuery } from "../../../hooks/useQuery";
import { getTalentSettings, listSkillCatalog, listTalentSkills, removeTalentSkill, saveTalentSettings, saveTalentSkill } from "../api";
import type { TalentSettings } from "../api";

const blank: TalentSettings = { bio: "", zone: "", hourly_rate: null, weekly_hour_limit: 20, flash_active: false, is_paused: false, pause_start_date: null, pause_end_date: null };

export default function TalentProfilePage() {
  const query = useQuery("talent-settings", getTalentSettings);
  const skills = useQuery("talent-skills", listTalentSkills);
  const catalog = useQuery("talent-skill-catalog", listSkillCatalog);
  const [newSkill, setNewSkill] = useState(""); const [level, setLevel] = useState("intermediaire");
  const [workMode, setWorkMode] = useState("les_deux"); const [skillRate, setSkillRate] = useState("");
  const [form, setForm] = useState(blank);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { if (query.data) setForm(query.data); }, [query.data]);
  if (query.error) return <ErrorMessage message={query.error} onRetry={query.reload} />;
  if (!query.data) return <Loading />;
  const field = "mt-1 min-h-11 w-full rounded-xl border border-line-strong bg-white px-3";
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(""); setMessage("");
    try { setForm(await saveTalentSettings(form)); setMessage("Votre profil a été enregistré."); }
    catch (e) { setError(errorMessage(e)); }
  }
  async function addSkill(event: React.FormEvent) { event.preventDefault(); setError(""); try { await saveTalentSkill(newSkill,{level,work_mode:workMode,hourly_rate:skillRate?Number(skillRate):null}); skills.reload(); setNewSkill(""); } catch(e) { setError(errorMessage(e)); } }
  return <><header><h1 className="text-3xl font-bold">Votre profil talent</h1><p className="mt-2 text-muted">Présentez vos conditions et gérez vos alertes Flash.</p></header>
    <Card><h2 className="mb-4 text-xl font-bold">Compétences</h2>
      {!skills.data || !catalog.data ? <p className="text-muted">Chargement des compétences…</p> : <><div className="grid gap-2">{skills.data.map((item)=><div key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-2"><p><b>{item.name}</b><span className="ml-2 text-sm text-muted">{item.level} · {item.work_mode} · {item.hourly_rate ?? "Tarif général"} DH/h</span></p><Button variant="outline" onClick={()=>void removeTalentSkill(item.id).then(skills.reload).catch((e:unknown)=>setError(errorMessage(e)))}>Retirer</Button></div>)}</div><form onSubmit={(e)=>void addSkill(e)} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><label className="text-sm">Compétence<select className={field} required value={newSkill} onChange={(e)=>setNewSkill(e.target.value)}><option value="">Choisir…</option>{catalog.data.filter((item)=>!skills.data?.some((own)=>own.id===item.id)).map((item)=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="text-sm">Niveau<select className={field} value={level} onChange={(e)=>setLevel(e.target.value)}><option value="debutant">Débutant</option><option value="intermediaire">Intermédiaire</option><option value="expert">Expert</option></select></label><label className="text-sm">Mode<select className={field} value={workMode} onChange={(e)=>setWorkMode(e.target.value)}><option value="presentiel">Sur place</option><option value="distance">À distance</option><option value="les_deux">Les deux</option></select></label><label className="text-sm">Tarif dédié (facultatif)<input className={field} type="number" min="0" value={skillRate} onChange={(e)=>setSkillRate(e.target.value)} /></label><Button type="submit" disabled={!newSkill} className="justify-self-start">Ajouter</Button></form></>}
    </Card>
    <Card><form onSubmit={(e) => void submit(e)} className="grid gap-5 md:max-w-3xl">
      <label className="text-sm font-semibold">Présentation<textarea className={`${field} min-h-28 py-3 font-normal`} maxLength={3000} value={form.bio ?? ""} onChange={(e) => setForm({...form, bio: e.target.value})} /></label>
      <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">Zone<input className={field} maxLength={150} value={form.zone ?? ""} onChange={(e) => setForm({...form, zone: e.target.value})} /></label><label className="text-sm font-semibold">Tarif horaire (DH)<input className={field} type="number" min="0" step="0.5" value={form.hourly_rate ?? ""} onChange={(e) => setForm({...form, hourly_rate: e.target.value ? Number(e.target.value) : null})} /></label></div>
      <label className="text-sm font-semibold">Plafond hebdomadaire (heures)<input className={field} type="number" min="1" max="80" step="0.5" value={form.weekly_hour_limit} onChange={(e) => setForm({...form, weekly_hour_limit: Number(e.target.value)})} /></label>
      <label className="flex items-start gap-3"><input type="checkbox" checked={form.flash_active} onChange={(e) => setForm({...form, flash_active: e.target.checked})} /><span><b>Recevoir les alertes Flash</b><span className="block text-sm text-muted">Les besoins urgents compatibles peuvent vous être notifiés.</span></span></label>
      <label className="flex items-start gap-3"><input type="checkbox" checked={form.is_paused} onChange={(e) => setForm({...form, is_paused: e.target.checked})} /><span><b>Mettre mon profil en pause</b><span className="block text-sm text-muted">Vous serez masqué des recherches pendant cette période.</span></span></label>
      {form.is_paused && <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm">Pause à partir du<input className={field} type="date" value={form.pause_start_date?.slice(0,10) ?? ""} onChange={(e) => setForm({...form, pause_start_date: e.target.value || null})} /></label><label className="text-sm">Jusqu’au<input className={field} type="date" value={form.pause_end_date?.slice(0,10) ?? ""} onChange={(e) => setForm({...form, pause_end_date: e.target.value || null})} /></label></div>}
      {error && <p role="alert" className="text-danger">{error}</p>}{message && <p role="status" className="text-emerald-700">{message}</p>}<Button type="submit" className="justify-self-start">Enregistrer</Button>
    </form></Card>
  </>;
}
