import { errorMessage } from "../api/client";
import { useToast } from "../hooks/useToast";
import { Button } from "./Button";

interface LoadMoreProps {
  label: string;
  /** Liste renvoyée par usePagedList. */
  list: {
    items: unknown[];
    total: number;
    isLoading: boolean;
    isLoadingMore: boolean;
    loadMore: () => Promise<void>;
  };
}

/** Bouton « Afficher plus », absent quand tout est déjà affiché. */
export default function LoadMore({ label, list }: LoadMoreProps) {
  const showToast = useToast();
  if (list.isLoading || list.items.length >= list.total) return null;
  return (
    <Button
      variant="outline"
      className="justify-self-center"
      disabled={list.isLoadingMore}
      onClick={() => {
        list.loadMore().catch((error: unknown) => showToast(errorMessage(error)));
      }}
    >
      {label}
    </Button>
  );
}
