/**
 * Affiche tout de suite le nouvel état d'un interrupteur, puis l'enregistre. Si
 * l'enregistrement échoue, l'ancien état est remis et l'erreur reste à afficher.
 */
export async function saveOrRevert(
  next: boolean,
  show: (value: boolean) => void,
  save: (value: boolean) => Promise<unknown>,
) {
  show(next);
  try {
    await save(next);
  } catch (error) {
    show(!next);
    throw error;
  }
}
