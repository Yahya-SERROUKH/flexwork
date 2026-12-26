import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, AnimatePresence, MotionConfig, useInView } from "framer-motion";
import { Link } from "react-router-dom";
import { Clock, ShieldCheck, Zap, ArrowRight, User, Building, ChevronDown } from "lucide-react";

import { MissionTimeline } from "./MissionTimeline";
import { SiteFooter } from "./SiteFooter";
import { BRAND_NAME } from "./constants";

import { request } from "./api";
import { DAYS as DAYS_OF_WEEK, type Slot } from "./WorkPanel";

const TIME_WINDOWS = [
  { label: "Tout horaire", start: 0, end: 0 },
  { label: "Matin", start: 9, end: 12 },
  { label: "Après-midi", start: 14, end: 17 },
  { label: "Soir", start: 18, end: 21 },
];

const CUSTOM_WINDOW = { label: "Sur mesure", start: 0, end: 0 };

function minutesSinceMidnight(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

const STORY_STEPS = [
  {
    num: "01",
    title: "Publiez votre besoin en 30 secondes",
    desc: "Définissez la date, le créneau exact, la zone et le tarif. Le système enregistre votre offre au statut 'Ouverte'.",
    tag: "Publication Structurée",
  },
  {
    num: "02",
    title: "Le Matching Automatique cible les 100% libres",
    desc: "En moins de 2 secondes, l'algorithme filtre les talents compétents, non soumis au Mode Pause et totalement disponibles sans chevauchement.",
    tag: "Temps réel < 2s",
  },
  {
    num: "03",
    title: "Pointage & Exécution sécurisée",
    desc: "Le talent retenu valide sa mission par QR Code sur place (présentiel) ou code PIN unique (à distance).",
    tag: "Double Pointage",
  }
];

function ScrollSection({ children, className, id, effect }: {
  children: ReactNode;
  className?: string;
  id?: string;
  effect?: "intro" | "agenda" | "roles";
}) {
  const anchor = useRef<HTMLDivElement>(null);
  // Agenda: trigger only when half the card is on screen, so the bounce
  // plays while scrolling to it instead of finishing unseen at page load.
  const visible = useInView(anchor, {
    margin: "-90px 0px -120px 0px",
    amount: effect === "agenda" ? 0.5 : "some",
  });

  return (
    <div ref={anchor} id={id} className={id ? "scroll-mt-24" : undefined}>
      <div className={className} data-entry={effect} data-visible={visible}>{children}</div>
    </div>
  );
}

export function LandingPage() {
  const [missionHours, setMissionHours] = useState(3);
  const [selectedDay, setSelectedDay] = useState("Jeudi");
  const [selectedCategory, setSelectedCategory] = useState("Tous");
  const [timeWindow, setTimeWindow] = useState(TIME_WINDOWS[0]);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("12:00");
  const custom = timeWindow === CUSTOM_WINDOW;
  const start = custom ? minutesSinceMidnight(startTime) : timeWindow.start * 60;
  const end = custom ? minutesSinceMidnight(endTime) : timeWindow.end * 60;
  const validWindow = !custom || start < end;
  const [activeStory, setActiveStory] = useState(0);
  const [activeRoleTab, setActiveRoleTab] = useState<"talent" | "client">("talent");

  const [availability, setAvailability] = useState<Slot[]>([]);
  const [agendaStatus, setAgendaStatus] = useState("Chargement des disponibilités…");
  useEffect(() => {
    let active = true;
    const load = () => request<Slot[]>("/talents/availability").then(slots => {
      if (active) { setAvailability(slots); setAgendaStatus(""); }
    }).catch(error => { if (active) setAgendaStatus(error.message); });
    void load();
    window.addEventListener("focus", load);
    return () => { active = false; window.removeEventListener("focus", load); };
  }, []);
  const dayTalents = availability.filter(slot => DAYS_OF_WEEK[slot.day] === selectedDay
    && (selectedCategory === "Tous" || slot.category === selectedCategory))
    .map(slot => ({ ...slot, startHour: minutesSinceMidnight(slot.start) / 60,
      endHour: minutesSinceMidnight(slot.end) / 60 }));
  const filteredTalents = dayTalents.filter(talent => validWindow
    && (!end || (minutesSinceMidnight(talent.start) <= start && minutesSinceMidnight(talent.end) >= end)));

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-[#faf7f1] text-[#1C2E6B] overflow-x-hidden font-sans">
      {/* Header */}
      <motion.header
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="sticky top-0 z-50 border-b border-[#1C2E6B]/10 bg-white/90 backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-3 sm:px-6 py-4">
          <Link to="/" className="flex items-center gap-2.5 text-xl font-bold tracking-tight">
            <span aria-hidden="true" className="brand-mark">w</span>
            {BRAND_NAME}
          </Link>
          <div className="flex items-center gap-2 sm:gap-4 text-xs sm:text-sm font-medium">
            <Link to="/auth/connexion" className="hover:text-[#E85B3C] transition">
              Se connecter
            </Link>
            <Link
              to="/auth/inscription"
              className="rounded-full bg-[#1C2E6B] px-5 py-2.5 text-white shadow-lg shadow-[#1C2E6B]/20 transition hover:bg-[#14224F]"
            >
              Créer un compte
            </Link>
          </div>
        </div>
      </motion.header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <ScrollSection effect="intro" className="hero-grid">
          <div>
            <h1 className="hero-title">Trouvez un talent<br /><em>vraiment libre.</em></h1>
            <p className="mt-5 max-w-md leading-relaxed text-slate-600">Besoin de renfort pour quelques heures ? Retrouvez les talents disponibles dans votre quartier, au jour qui vous convient.</p>
            <a href="#agenda" className="mt-6 inline-flex items-center gap-3 rounded-full bg-[#1C2E6B] px-6 py-3 font-semibold text-white">
              Explorer les disponibilités <ArrowRight size={17} />
            </a>
          </div>
          <div className="mission-estimate">
            <h2 className="text-2xl font-bold">Combien prévoir pour un renfort ?</h2>
            <p className="mt-2 text-sm text-blue-100">Exemple pour l’accueil et la vente à 45 DH par heure.</p>
            <div className="my-6 flex items-baseline justify-between border-b border-dashed border-white/30 pb-5">
              <span className="text-sm">Budget estimé</span>
              <output htmlFor="mission-hours" className="text-4xl font-bold tabular-nums text-orange-200">
                {missionHours * 45} <small className="text-lg">DH</small>
              </output>
            </div>
            <label htmlFor="mission-hours" className="flex justify-between text-sm font-semibold">
              Durée de la mission <span>{missionHours} h</span>
            </label>
            <input id="mission-hours" type="range" min={1} max={8} value={missionHours}
              aria-valuetext={missionHours + " heures"} onChange={event => setMissionHours(Number(event.target.value))}
              className="my-2 block h-7 w-full cursor-pointer accent-orange-300" />
            <a href="#agenda" onClick={() => {
              setSelectedCategory("Tous");
              setTimeWindow(CUSTOM_WINDOW);
              setStartTime("09:00");
              setEndTime(String(9 + missionHours).padStart(2, "0") + ":00");
            }} className="inline-flex items-center gap-2 py-2 text-sm font-bold text-orange-200 hover:underline">
              Explorer le créneau de 9 h à {9 + missionHours} h <ArrowRight size={16} />
            </a>
          </div>
        </ScrollSection>

        {/* BOUNCING & FLOATING INTERACTIVE MATCHER */}
        <ScrollSection effect="agenda" id="agenda"
          className="mx-auto scroll-mt-24 rounded-3xl border border-[#1C2E6B]/20 bg-white p-4 sm:p-8 shadow-sm text-left relative z-10"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#b74931]">Agenda interactif</span>
              <h2 className="mt-1 text-2xl font-bold">Quand avez-vous besoin de renfort ?</h2>
            </div>
            <label className="grid gap-1 text-xs font-semibold">
              Métier
              <select value={selectedCategory} onChange={event => setSelectedCategory(event.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="Tous">Tous les métiers</option>
                {[...new Set(availability.map(talent => talent.category))].map(category =>
                  <option key={category}>{category}</option>)}
              </select>
            </label>
          </div>
          <div role="group" aria-label="Jour de la semaine" className="mt-6 grid grid-cols-7 rounded-2xl bg-[#f6f3ed] p-1">
            {DAYS_OF_WEEK.map(day => (
              <button key={day} aria-label={day} aria-pressed={selectedDay === day}
                onClick={() => setSelectedDay(day)}
                className="relative isolate min-h-11 rounded-xl text-xs font-semibold sm:text-sm aria-pressed:text-white">
                {selectedDay === day && <motion.span aria-hidden="true" layoutId="agenda-day"
                  transition={{ type: "spring", stiffness: 400, damping: 38 }}
                  className="absolute inset-0 -z-10 rounded-xl bg-[#1C2E6B]" />}
                <span className="sm:hidden">{day.slice(0, 3)}</span>
                <span className="hidden sm:inline">{day}</span>
              </button>
            ))}
          </div>
          <MissionTimeline talents={dayTalents} start={start} end={end} onChange={(from, to) => {
            setStartTime(from);
            setEndTime(to);
            setTimeWindow(CUSTOM_WINDOW);
          }} />
          <div role="group" aria-label="Créneau horaire" className="my-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[...TIME_WINDOWS, CUSTOM_WINDOW].map(window => (
              <button key={window.label} aria-pressed={timeWindow === window} onClick={() => setTimeWindow(window)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-left text-sm transition-colors aria-pressed:border-[#b74931] aria-pressed:bg-[#fff2e9]">
                <strong className="block">{window.label}</strong>
                <span className="text-xs text-slate-600">{window.end ? window.start + " h – " + window.end + " h" : window === CUSTOM_WINDOW ? "Heures au choix" : "Toute la journée"}</span>
              </button>
            ))}
          </div>
          {custom && (
            <fieldset className="mb-5 grid grid-cols-2 gap-3 sm:max-w-md">
              <legend className="sr-only">Horaires de la mission</legend>
              <label className="grid gap-1 text-sm font-semibold">Heure de début
                <input type="time" required value={startTime} onChange={event => setStartTime(event.target.value)}
                  className="min-w-0 rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="grid gap-1 text-sm font-semibold">Heure de fin
                <input type="time" required value={endTime} onChange={event => setEndTime(event.target.value)}
                  aria-invalid={!validWindow} aria-describedby={!validWindow ? "time-error" : undefined}
                  className="min-w-0 rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              {!validWindow && <p id="time-error" className="col-span-2 text-sm text-red-700">
                Indiquez deux horaires, avec une fin après le début.
              </p>}
            </fieldset>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <span role="status" className="text-sm font-semibold">
              {selectedDay} · {custom && validWindow ? startTime + " – " + endTime : timeWindow.label} · {filteredTalents.length} {filteredTalents.length > 1 ? "créneaux disponibles" : "créneau disponible"}
            </span>
            <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full flex items-center gap-1.5 shadow-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-500 " /> {agendaStatus || "Disponibilités publiées"}
            </span>
          </div>

          <div className="relative h-80 space-y-3 overflow-y-auto p-1 sm:h-72">
            <AnimatePresence initial={false} mode="popLayout">
              {filteredTalents.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="py-12 text-center text-gray-500 bg-gray-50 rounded-2xl border border-dashed border-gray-200"
                >
                  <p className="font-semibold">{validWindow ? "Aucun talent disponible pour cette recherche." : "En attente d’un horaire valide."}</p>
                  {validWindow && <p className="text-xs mt-1">Essayez un autre créneau, jour ou métier.</p>}
                </motion.div>
              ) : (
                filteredTalents.map((talent) => (
                  <motion.div
                    key={talent.id}
                    layout="position"
                    initial={{ opacity: 0, y: 5, scale: 1 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl border border-[#1C2E6B]/15 bg-white shadow-sm transition gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <motion.div
                        whileHover={{ rotate: [0, -10, 10, 0] }}
                        className={`w-12 h-12 rounded-2xl bg-[#1C2E6B] text-white flex items-center justify-center font-bold text-lg shadow-md`}
                      >
                        {talent.name.charAt(0)}
                      </motion.div>
                      <div>
                        <h4 className="font-bold text-[#1C2E6B]">{talent.name}</h4>
                        <p className="text-xs text-gray-500">{talent.category} · {talent.zone}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4">
                      <div className="text-right">
                        <span className="block font-extrabold text-[#1C2E6B]">{talent.hourlyRate ? talent.hourlyRate + " DH/h" : "Tarif à préciser"}</span>
                        <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-2.5 py-0.5 rounded-full inline-block mt-0.5 shadow-xs">
                          {talent.start} – {talent.end}
                        </span>
                      </div>
                      <Link
                        to="/auth/espace"
                        className="text-xs font-bold bg-[#1C2E6B] text-white px-4 py-2.5 rounded-xl hover:bg-[#E85B3C] transition shadow-md hover:scale-105"
                      >
                        Mon espace
                      </Link>
                    </div>
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>

          <div className="mt-8 text-center">
            <Link
              to="/auth/inscription"
              className="inline-flex items-center gap-2 rounded-2xl bg-[#1C2E6B] px-8 py-4 text-sm font-bold text-white shadow-xl shadow-[#1C2E6B]/20 transition hover:bg-[#14224F] hover:scale-105"
            >
              Créer mon compte pour tester en production <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </ScrollSection>
      </section>

      {/* BOUNCING SCROLL REVEAL CARDS SECTION */}
      <section className="bg-white py-28 border-y border-[#1C2E6B]/10 relative">
        <div className="mx-auto max-w-6xl px-6">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ amount: 0.22 }}
            className="text-center max-w-2xl mx-auto mb-16"
          >
            <span className="text-xs font-bold uppercase tracking-widest text-[#E85B3C]">Expérience Immersive</span>
            <h2 className="text-3xl font-extrabold tracking-tight mt-1">Comment fonctionne Waggle ?</h2>
            <p className="mt-2 text-sm text-gray-500">Cliquez sur chaque étape pour révéler les secrets de l'architecture.</p>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {STORY_STEPS.map((s, idx) => (
              <motion.div
                key={s.num}
                onViewportEnter={entry => entry?.target.setAttribute("data-entered", "true")}
                onViewportLeave={entry => entry?.target.removeAttribute("data-entered")}
                viewport={{ amount: 0.18 }}
                className="story-step flex"
              >
                <div
                  onClick={() => setActiveStory(idx)}
                  style={{ animationDelay: idx * 140 + "ms" }}
                  className={`w-full cursor-pointer rounded-3xl border p-8 transition-colors relative overflow-hidden shadow-lg ${
                    activeStory === idx
                      ? "bg-[#1C2E6B] text-white border-[#1C2E6B] shadow-2xl ring-4 ring-[#1C2E6B]/20"
                      : "bg-[#FBF6EE] text-[#1C2E6B] border-[#1C2E6B]/15 hover:border-[#1C2E6B]/40"
                  }`}
                >
                  <div className="flex items-center justify-between mb-6">
                    <span className={`text-xs font-black uppercase tracking-wider px-3.5 py-1.5 rounded-full ${
                      activeStory === idx ? "bg-[#E85B3C] text-white shadow-md" : "bg-[#1C2E6B]/10 text-[#1C2E6B]"
                    }`}>
                      {s.tag}
                    </span>
                    <span className={`text-4xl font-black ${activeStory === idx ? "text-white/20" : "text-[#1C2E6B]/10"}`}>
                      {s.num}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold">{s.title}</h3>
                  <p className={`mt-3 text-sm leading-relaxed ${activeStory === idx ? "text-white/85" : "text-gray-600"}`}>
                    {s.desc}
                  </p>
                  <div className="mt-6 pt-4 border-t border-current/10 flex items-center justify-between text-xs font-bold">
                    <span>Explorer les détails</span>
                    <ChevronDown className={`h-4 w-4 transition-transform ${activeStory === idx ? "rotate-180 text-[#E85B3C]" : ""}`} />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* BOUNCING FLASH BANNER */}
      <section className="bg-[#1C2E6B] py-24 text-white relative overflow-hidden shadow-2xl">
        <div className="absolute -right-20 -bottom-20 w-80 h-80 bg-[#E85B3C]/30 rounded-full blur-[90px] pointer-events-none" />
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-2">
            <motion.div
              initial={{ opacity: 0, x: -85 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ amount: 0.22 }}
              transition={{ type: "spring", stiffness: 150, damping: 20 }}
            >
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E85B3C] px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white shadow-xl shadow-[#E85B3C]/50">
                <Zap className="h-3.5 w-3.5" /> Urgence Jour-Même
              </span>
              <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl leading-tight">
                Un absent ce matin ? Lancez un Remplacement Flash.
              </h2>
              <p className="mt-4 text-base text-white/85 leading-relaxed">
                Les talents disponibles et alertes Flash activées reçoivent une notification prioritaire immédiate. Attribuez au premier éligible.
              </p>
              <div className="mt-8">
                <Link
                  to="/auth/inscription"
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#E85B3C] px-8 py-4 font-bold text-white shadow-2xl shadow-[#E85B3C]/40 transition hover:bg-[#d44d2e] hover:scale-105"
                >
                  Publier une offre Flash <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 85, scale: 0.92 }}
              whileInView={{ opacity: 1, x: 0, scale: 1 }}
              viewport={{ amount: 0.22 }}
              transition={{ type: "spring", stiffness: 150, damping: 20 }}
              whileHover={{ scale: 1.02 }}
              className="rounded-3xl bg-white/10 p-8 backdrop-blur-xl border border-white/20 shadow-2xl"
            >
              <div className="flex items-center justify-between text-xs text-white/75">
                <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> Aujourd'hui, 11h - 15h</span>
                <span className="rounded-full bg-[#E85B3C] px-3 py-1 text-white font-black tracking-wider animate-pulse shadow">FLASH</span>
              </div>
              <div className="mt-5 text-2xl font-black">Caisse express à Gauthier</div>
              <p className="text-sm text-white/85 mt-2">Tarif : 60 DH/h · 240 DH estimés</p>
              <div className="mt-6 flex items-center justify-between pt-4 border-t border-white/15 text-xs text-white/75">
                <span>3 talents notifiés instantanément</span>
                <span className="text-emerald-400 font-bold flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400 " /> Actif</span>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ROLE SWITCHER CTA */}
      <section className="py-28 relative bg-[#faf7f1]">
        <ScrollSection effect="roles" className="mx-auto max-w-4xl px-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ amount: 0.22 }}
            className="inline-flex p-1.5 rounded-2xl bg-[#1C2E6B]/10 mb-8 border border-[#1C2E6B]/15 shadow-sm"
          >
            <button
              onClick={() => setActiveRoleTab("talent")}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm transition ${
                activeRoleTab === "talent" ? "bg-[#1C2E6B] text-white shadow-lg" : "text-[#1C2E6B] hover:bg-black/5"
              }`}
            >
              <User className="h-4 w-4" /> Espace Talent
            </button>
            <button
              onClick={() => setActiveRoleTab("client")}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm transition ${
                activeRoleTab === "client" ? "bg-[#1C2E6B] text-white shadow-lg" : "text-[#1C2E6B] hover:bg-black/5"
              }`}
            >
              <Building className="h-4 w-4" /> Espace Client
            </button>
          </motion.div>

          <AnimatePresence mode="wait">
            {activeRoleTab === "talent" ? (
              <motion.div
                key="talent"
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -15 }}
                transition={{ type: "spring", stiffness: 200, damping: 20 }}
                className="rounded-3xl border border-[#1C2E6B]/20 bg-[#F2DFC4] p-10 md:p-14 text-center shadow-2xl relative overflow-hidden"
              >
                <div className="max-w-xl mx-auto">
                  <h3 className="text-3xl sm:text-4xl font-extrabold text-[#1C2E6B]">Vous avez du temps libre ?</h3>
                  <p className="mt-4 text-base text-[#1C2E6B]/80 leading-relaxed">
                    Exposez vos disponibilités réelles, fixez votre tarif horaire, choisissez votre zone et activez le mode Pause Examens en un clic. Ne ratez plus aucune opportunité de complément de revenu.
                  </p>
                  <div className="mt-8">
                    <Link
                      to="/auth/inscription"
                      className="inline-flex items-center gap-2 rounded-2xl bg-[#1C2E6B] px-8 py-4 font-bold text-white shadow-2xl transition hover:bg-[#14224F] hover:scale-105"
                    >
                      Créer un compte Talent <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="client"
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -15 }}
                transition={{ type: "spring", stiffness: 200, damping: 20 }}
                className="rounded-3xl border border-[#1C2E6B]/20 bg-[#1C2E6B] p-10 md:p-14 text-center text-white shadow-2xl relative overflow-hidden"
              >
                <div className="max-w-xl mx-auto">
                  <h3 className="text-3xl sm:text-4xl font-extrabold">Vous cherchez un renfort ?</h3>
                  <p className="mt-4 text-base text-white/85 leading-relaxed">
                    Publiez vos besoins structurés, comparez instantanément les talents disponibles classés par score de fiabilité, et validez vos missions par pointage QR Code.
                  </p>
                  <div className="mt-8">
                    <Link
                      to="/auth/inscription?role=client"
                      className="inline-flex items-center gap-2 rounded-2xl bg-white px-8 py-4 font-bold text-[#1C2E6B] shadow-2xl transition hover:bg-gray-100 hover:scale-105"
                    >
                      Créer un compte Client <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </ScrollSection>
      </section>

      {/* Reliability Score */}
      <section className="border-t border-[#1C2E6B]/10 bg-white py-20">
        <div className="mx-auto max-w-5xl px-6 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ amount: 0.22 }}>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-3.5 py-1.5 rounded-full mb-3 shadow-sm">
              <ShieldCheck className="h-4 w-4" /> Confiance & Transparence
            </div>
            <h3 className="text-2xl font-extrabold">Un score de fiabilité calculé automatiquement</h3>
            <p className="text-sm text-gray-500 mt-2">Basé sur l'historique réel des deux parties sur la plateforme.</p>
          </motion.div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              { val: "50 %", label: "Note moyenne des clients" },
              { val: "30 %", label: "Ponctualité au pointage" },
              { val: "20 %", label: "Missions honorées (sans annulation)" }
            ].map((stat, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ amount: 0.22 }}
                transition={{ delay: i * 0.15, type: "spring", stiffness: 200 }}
                whileHover={{ y: -6, scale: 1.03 }}
                className="bg-[#faf7f1] p-8 rounded-3xl border border-[#1C2E6B]/10 shadow-lg"
              >
                <div className="text-4xl font-black text-[#1C2E6B]">{stat.val}</div>
                <div aria-hidden="true" className="mt-4 h-2 overflow-hidden rounded-full bg-[#1C2E6B]/10">
                  <motion.div className="h-full origin-left rounded-full bg-[#b74931]"
                    style={{ width: stat.val.replace(" ", "") }}
                    initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }}
                    viewport={{ amount: 1 }} transition={{ duration: 1.2, delay: i * .12 }}
                  />
                </div>
                <div className="mt-3 text-xs font-bold text-gray-700">{stat.label}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <SiteFooter />
    </div>
    </MotionConfig>
  );
}
