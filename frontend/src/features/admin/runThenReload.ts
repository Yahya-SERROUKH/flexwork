import { ApiError } from "./api";

/**
 * Lance une décision puis recharge la liste. En cas de conflit (409), un autre admin a pu
 * décider avant : la liste est rechargée aussi, et l'erreur reste à afficher.
 */
export async function runThenReload(action: () => Promise<unknown>, reload: () => void) {
  try {
    await action();
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) reload();
    throw error;
  }
  reload();
}
