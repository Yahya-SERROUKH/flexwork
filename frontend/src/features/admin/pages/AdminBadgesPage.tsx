import { listBadges, reviewBadge } from "../api";
import { BadgeItem } from "../components/BadgeItem";
import { FilterSelect } from "../components/FilterSelect";
import { PagedList } from "../components/PagedList";
import { card, errorBox, muted } from "../components/styles";
import { useAction } from "../hooks/useAction";
import { usePagedList } from "../hooks/usePagedList";
import { BADGE_STATUS_LABELS } from "../labels";
import { runThenReload } from "../runThenReload";
import type { BadgeFilters } from "../types";

const PENDING_BADGES: BadgeFilters = { status: "en_attente" };
const STATUS_OPTIONS = { "": "Tous les statuts", ...BADGE_STATUS_LABELS };

export function AdminBadgesPage() {
  const badges = usePagedList(listBadges, PENDING_BADGES);
  const { busy, error, run } = useAction();

  return (
    <main className="min-h-screen bg-[#f7f8fb] text-[#1b2a4a]">
      <div className="grid max-w-[1320px] grid-cols-1 gap-6 px-4 py-7 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[32px] leading-tight font-bold tracking-tight">Badges à valider</h1>
            <p className={muted}>Vérifiez le justificatif avant d’accepter.</p>
          </div>
          <div className="w-full sm:w-56">
            <FilterSelect
              label="Filtrer les badges par statut"
              value={badges.filters.status}
              options={STATUS_OPTIONS}
              onChange={(status) => badges.changeFilters({ status })}
            />
          </div>
        </div>
        {/* Au-dessus de la liste : le message reste visible si la demande disparaît. */}
        {error && (
          <p role="alert" className={`${errorBox} sticky top-4 z-10`}>
            {error}
          </p>
        )}
        <section className={card} aria-label="Demandes de badge">
          <PagedList
            label="demandes de badge"
            list={badges}
            emptyText={
              badges.filters.status === "en_attente"
                ? "Aucune demande en attente."
                : "Aucune demande trouvée."
            }
          >
            {(items) => (
              <ul className="divide-y divide-[#dfe4ee]">
                {items.map((badge) => (
                  <li key={badge.id} className="py-4">
                    <BadgeItem
                      badge={badge}
                      busy={busy}
                      onDecide={(status) =>
                        run(() => runThenReload(() => reviewBadge(badge.id, status), badges.reload))
                      }
                    />
                  </li>
                ))}
              </ul>
            )}
          </PagedList>
        </section>
      </div>
    </main>
  );
}
