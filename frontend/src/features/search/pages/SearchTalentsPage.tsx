import { useSearchParams } from "react-router-dom";
import { errorMessage } from "../../../api/client";
import { Button } from "../../../components/Button";
import { EmptyState, ErrorMessage, Loading } from "../../../components/Feedback";
import Hero from "../../../components/Hero";
import Icon from "../../../components/Icon";
import LoadMore from "../../../components/LoadMore";
import PageTitle from "../../../components/PageTitle";
import SegmentedControl from "../../../components/SegmentedControl";
import { usePagedList } from "../../../hooks/usePagedList";
import { useQuery } from "../../../hooks/useQuery";
import { useToast } from "../../../hooks/useToast";
import { setFavorite } from "../../client/api";
import { getSearchOptions, searchTalents } from "../api";
import SearchFilters from "../components/SearchFilters";
import SkillChips from "../components/SkillChips";
import TalentResultCard from "../components/TalentResultCard";
import { readCriteria, writeCriteria } from "../criteria";
import type { SearchCriteria, SortOrder, TalentMatch } from "../types";

const MODES = [
  { value: "", label: "Tous" },
  { value: "presentiel", label: "Sur place" },
  { value: "distance", label: "À distance" },
] as const;

const MAX_RATES = ["70", "90", "120", "150"];

const SMALL_SELECT =
  "min-h-11 rounded-full border border-line-strong bg-white px-4 text-sm text-ink";

function resultsTitle(total: number, skillName: string | undefined): string {
  const plural = total > 1 ? "s" : "";
  const skill = skillName ? ` en ${skillName.toLowerCase()}` : "";
  return `${total} talent${plural} libre${plural}${skill}`;
}

export default function SearchTalentsPage() {
  const [params, setParams] = useSearchParams();
  const showToast = useToast();
  const criteria = readCriteria(params);
  const search = writeCriteria(criteria).toString();

  const options = useQuery("options", getSearchOptions);
  const talents = usePagedList(search, (offset, signal) => searchTalents(criteria, offset, signal));
  const skills = options.data?.skills ?? [];
  const selectedSkill = skills.find((skill) => skill.id === criteria.skillId);

  function update(changes: Partial<SearchCriteria>) {
    const next = writeCriteria({ ...criteria, ...changes });
    // Relancer la même recherche doit quand même actualiser les résultats.
    if (next.toString() === search) talents.reload();
    else setParams(next);
  }

  async function toggleFavorite({ id, is_favorite: wasFavorite, first_name: name }: TalentMatch) {
    talents.updateItem(id, { is_favorite: !wasFavorite });
    try {
      await setFavorite(id, !wasFavorite);
      showToast(wasFavorite ? `${name} retiré de vos favoris` : `${name} ajouté à vos favoris`);
    } catch (error) {
      talents.updateItem(id, { is_favorite: wasFavorite });
      showToast(errorMessage(error));
    }
  }

  const isFirstLoad = talents.isLoading && talents.items.length === 0;
  return (
    <>
      <Hero className="grid gap-5">
        <div>
          <PageTitle>Qui est libre ?</PageTitle>
          <p>Choisissez un moment : seuls les talents disponibles s’affichent.</p>
        </div>
        <SearchFilters
          key={[criteria.date, criteria.start, criteria.end, criteria.zone].join("|")}
          initial={criteria}
          zones={options.data?.zones ?? []}
          onSearch={update}
        />
      </Hero>
      {options.error && <ErrorMessage message={options.error} onRetry={options.reload} />}
      <SkillChips
        skills={skills}
        selectedId={criteria.skillId}
        onSelect={(skillId) => update({ skillId })}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 aria-live="polite" className="text-xl font-bold">
          {talents.isLoading
            ? "Recherche en cours…"
            : resultsTitle(talents.total, selectedSkill?.name)}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControl
            label="Mode de travail"
            options={MODES}
            value={criteria.mode}
            onChange={(mode) => update({ mode })}
          />
          <select
            aria-label="Tarif maximal"
            className={SMALL_SELECT}
            value={criteria.maxRate}
            onChange={(event) => update({ maxRate: event.target.value })}
          >
            <option value="">Tous les tarifs</option>
            {MAX_RATES.map((rate) => (
              <option key={rate} value={rate}>
                Jusqu’à {rate} DH/h
              </option>
            ))}
          </select>
          <select
            aria-label="Trier"
            className={SMALL_SELECT}
            value={criteria.sort}
            onChange={(event) => update({ sort: event.target.value as SortOrder })}
          >
            <option value="compatibilite">Compatibilité</option>
            <option value="tarif">Tarif</option>
          </select>
        </div>
      </div>

      {criteria.name && (
        <button
          type="button"
          onClick={() => update({ name: "" })}
          className="inline-flex min-h-11 items-center gap-2 justify-self-start rounded-full bg-ink px-4 text-sm font-bold text-white"
        >
          Nom : {criteria.name}
          <Icon name="x" className="size-4" />
          <span className="sr-only">Retirer ce filtre</span>
        </button>
      )}

      {isFirstLoad && <Loading />}
      {talents.error && <ErrorMessage message={talents.error} onRetry={talents.reload} />}
      {!talents.isLoading && !talents.error && talents.total === 0 && (
        <EmptyState title="Aucun talent libre sur ce créneau">
          <p className="text-muted">
            Essayez un créneau plus court, un autre jour ou plus de choix.
          </p>
          <Button
            variant="outline"
            onClick={() => update({ skillId: "", mode: "", zone: "", maxRate: "", name: "" })}
          >
            Retirer les filtres
          </Button>
        </EmptyState>
      )}

      <div
        aria-busy={talents.isLoading}
        className={`grid gap-5 md:grid-cols-2 xl:grid-cols-3 min-[106rem]:grid-cols-4 ${talents.isLoading ? "opacity-60" : ""}`}
      >
        {talents.items.map((talent) => (
          <TalentResultCard
            key={talent.id}
            talent={talent}
            slot={criteria}
            search={search}
            onToggleFavorite={(item) => void toggleFavorite(item)}
          />
        ))}
      </div>
      <LoadMore list={talents} label="Afficher plus de talents" />
    </>
  );
}
