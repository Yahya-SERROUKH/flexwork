const amountFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

/** 1050 → « 1 050 DH » */
export function formatDirhams(amount: number): string {
  return `${amountFormat.format(amount)} DH`;
}

/** 4.8 → « 4,8 » */
export function formatScore(score: number): string {
  return score.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
