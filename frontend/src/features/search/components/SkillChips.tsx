import Icon from "../../../components/Icon";
import type { IconName } from "../../../components/Icon";
import type { SkillOption } from "../types";

const ICONS: Record<string, IconName> = {
  "Service en salle": "cup",
  Barista: "cup",
  Caisse: "card",
  Accueil: "users",
  Traduction: "lang",
  "Design graphique": "pen",
  "Soutien scolaire": "book",
};

interface SkillChipsProps {
  skills: SkillOption[];
  selectedId: string;
  onSelect: (skillId: string) => void;
}

/** Une seule compétence à la fois ; recliquer dessus retire le filtre. */
export default function SkillChips({ skills, selectedId, onSelect }: SkillChipsProps) {
  return (
    <div role="group" aria-label="Compétences" className="flex flex-wrap gap-2.5">
      {skills.map(({ id, name }) => {
        const isSelected = id === selectedId;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(isSelected ? "" : id)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm ${
              isSelected
                ? "border-ink bg-ink font-bold text-white"
                : "border-line-strong bg-white font-medium hover:bg-mist"
            }`}
          >
            <Icon
              name={ICONS[name] ?? "brief"}
              className={`size-[18px] ${isSelected ? "" : "text-brand"}`}
            />
            {name}
          </button>
        );
      })}
    </div>
  );
}
