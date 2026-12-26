import { createSkill, createZone, listSkills, listZones } from "../api";
import { CatalogList } from "../components/CatalogList";
import { SkillForm } from "../components/SkillForm";
import { SkillRow } from "../components/SkillRow";
import { card } from "../components/styles";
import { ZoneForm } from "../components/ZoneForm";
import { ZoneRow } from "../components/ZoneRow";
import { usePagedList } from "../hooks/usePagedList";

const NO_SEARCH = { search: "" };

export function AdminCatalogPage() {
  const skills = usePagedList(listSkills, NO_SEARCH);
  const zones = usePagedList(listZones, NO_SEARCH);

  return (
    <main className="min-h-screen bg-[#f7f8fb] text-[#1b2a4a]">
      <div className="grid max-w-[1320px] gap-6 px-4 py-7 sm:px-8">
        <h1 className="text-[32px] leading-tight font-bold tracking-tight">Compétences et zones</h1>
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <section className={card} aria-labelledby="skills-title">
            <h2 id="skills-title" className="text-xl font-bold">
              Compétences
            </h2>
            <SkillForm onSubmit={(data) => createSkill(data).then(skills.reload)} />
            <CatalogList
              label="compétences"
              list={skills}
              renderItem={(skill) => <SkillRow skill={skill} onChange={skills.reload} />}
            />
          </section>
          <section className={card} aria-labelledby="zones-title">
            <h2 id="zones-title" className="text-xl font-bold">
              Zones
            </h2>
            <ZoneForm onSubmit={(name) => createZone(name).then(zones.reload)} />
            <CatalogList
              label="zones"
              list={zones}
              renderItem={(zone) => <ZoneRow zone={zone} onChange={zones.reload} />}
            />
          </section>
        </div>
      </div>
    </main>
  );
}
