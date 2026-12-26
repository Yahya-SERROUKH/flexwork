import { closeReport, listAccounts, listReports } from "../api";
import { AccountRow } from "../components/AccountRow";
import { FilterSelect } from "../components/FilterSelect";
import { PagedList } from "../components/PagedList";
import { ReportItem } from "../components/ReportItem";
import { SearchInput } from "../components/SearchInput";
import { card, errorBox } from "../components/styles";
import { useAction } from "../hooks/useAction";
import { usePagedList } from "../hooks/usePagedList";
import { ACCOUNT_STATUS_LABELS, REPORT_STATUS_LABELS, ROLE_LABELS } from "../labels";
import { runThenReload } from "../runThenReload";
import type { AccountFilters, ReportFilters } from "../types";

const ALL_ACCOUNTS: AccountFilters = { search: "", role: "", status: "" };
const PENDING_REPORTS: ReportFilters = { status: "en_attente" };

const ROLE_OPTIONS = { "": "Tous les rôles", ...ROLE_LABELS };
const ACCOUNT_STATUS_OPTIONS = { "": "Tous les statuts", ...ACCOUNT_STATUS_LABELS };
const REPORT_STATUS_OPTIONS = { "": "Tous les statuts", ...REPORT_STATUS_LABELS };

export function AdminAccountsPage() {
  const accounts = usePagedList(listAccounts, ALL_ACCOUNTS);
  const reports = usePagedList(listReports, PENDING_REPORTS);
  const { busy, error, run } = useAction();

  // Clore un signalement peut changer le statut « Signalé » d'un compte.
  const reloadAll = () => {
    accounts.reload();
    reports.reload();
  };

  return (
    <main className="min-h-screen bg-[#f7f8fb] text-[#1b2a4a]">
      <div className="grid max-w-[1320px] grid-cols-1 gap-6 px-4 py-7 sm:px-8">
        <h1 className="text-[32px] leading-tight font-bold tracking-tight">Comptes</h1>

        <section className={card} aria-label="Liste des comptes">
          <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
            <SearchInput
              label="Rechercher un compte par nom ou e-mail"
              value={accounts.filters.search}
              onChange={(search) => accounts.changeFilters({ search })}
            />
            <FilterSelect
              label="Filtrer les comptes par rôle"
              value={accounts.filters.role}
              options={ROLE_OPTIONS}
              onChange={(role) => accounts.changeFilters({ role })}
            />
            <FilterSelect
              label="Filtrer les comptes par statut"
              value={accounts.filters.status}
              options={ACCOUNT_STATUS_OPTIONS}
              onChange={(status) => accounts.changeFilters({ status })}
            />
          </div>
          <PagedList label="comptes" list={accounts} emptyText="Aucun compte trouvé.">
            {(items) => (
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-[720px] text-left">
                  <thead className="text-sm text-[#56617b]">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Nom</th>
                      <th className="py-2 pr-4 font-medium">Rôle</th>
                      <th className="py-2 pr-4 font-medium">Inscrit le</th>
                      <th className="py-2 pr-4 font-medium">Statut</th>
                      <th className="py-2">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((account) => (
                      <AccountRow key={account.id} account={account} onChange={accounts.reload} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </PagedList>
        </section>

        <section className={card} aria-labelledby="reports-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="reports-title" className="text-xl font-bold">
              Signalements
            </h2>
            <div className="w-full sm:w-56">
              <FilterSelect
                label="Filtrer les signalements par statut"
                value={reports.filters.status}
                options={REPORT_STATUS_OPTIONS}
                onChange={(status) => reports.changeFilters({ status })}
              />
            </div>
          </div>
          {/* Au-dessus de la liste : le message reste visible si le signalement disparaît. */}
          {error && (
            <p role="alert" className={`${errorBox} sticky top-4 z-10`}>
              {error}
            </p>
          )}
          <PagedList
            label="signalements"
            list={reports}
            emptyText={
              reports.filters.status === "en_attente"
                ? "Aucun signalement en attente."
                : "Aucun signalement trouvé."
            }
          >
            {(items) => (
              <ul className="divide-y divide-[#dfe4ee]">
                {items.map((report) => (
                  <li key={report.id} className="py-4">
                    <ReportItem
                      report={report}
                      busy={busy}
                      onClose={(decision) =>
                        run(() => runThenReload(() => closeReport(report.id, decision), reloadAll))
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
