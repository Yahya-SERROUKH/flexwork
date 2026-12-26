import type { ReactNode } from "react";
import type { PagedListState } from "../hooks/usePagedList";
import { PagedList } from "./PagedList";
import { SearchInput } from "./SearchInput";

type Props<T> = {
  label: string;
  list: PagedListState<T, { search: string }>;
  renderItem: (item: T) => ReactNode;
};

export function CatalogList<T extends { id: string }>({ label, list, renderItem }: Props<T>) {
  const { search } = list.filters;

  return (
    <div className="grid grid-cols-1 gap-3">
      <SearchInput
        label={`Rechercher dans les ${label}`}
        value={search}
        onChange={(value) => list.changeFilters({ search: value })}
      />
      <PagedList
        label={label}
        list={list}
        emptyText={
          search ? "Aucun résultat pour cette recherche." : `Aucun élément dans les ${label}.`
        }
      >
        {(items) => (
          <ul className="divide-y divide-[#dfe4ee]">
            {items.map((item) => (
              <li key={item.id} className="py-2.5">
                {renderItem(item)}
              </li>
            ))}
          </ul>
        )}
      </PagedList>
    </div>
  );
}
