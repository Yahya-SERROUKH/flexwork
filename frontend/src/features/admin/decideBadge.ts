import { ApiError, reviewBadge } from "./api";
import type { BadgeDecision } from "./types";

/**
 * Envoie la décision puis recharge la liste. En cas de conflit (409), un autre admin a pu
 * décider avant : la liste est rechargée aussi, et l'erreur reste à afficher.
 */
export async function decideBadge(id: string, status: BadgeDecision, reload: () => void) {
  try {
    await reviewBadge(id, status);
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) reload();
    throw error;
  }
  reload();
}
