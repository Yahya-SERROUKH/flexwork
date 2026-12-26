export type FaqItem = { question: string; answer: string };
export type FaqSection = { title: string; items: FaqItem[] };

// Les réponses décrivent des règles de l'application : à corriger ici si elles changent.
// \u00a0 : espace insécable, pour que « ? » et « : » ne passent pas seuls à la ligne.
export const FAQ: FaqSection[] = [
  {
    title: "Administration",
    items: [
      {
        question: "Comment traiter une demande de badge\u00a0?",
        answer:
          "Dans « Badges », ouvrez le justificatif, puis choisissez Valider ou Refuser. La décision est définitive.",
      },
      {
        question: "Que se passe-t-il quand je suspends un compte\u00a0?",
        answer:
          "La personne ne peut plus utiliser FlexWork. Ses données sont conservées et vous pouvez réactiver le compte à tout moment. Un compte administrateur ne peut pas être suspendu.",
      },
      {
        question: "Comment traiter un signalement\u00a0?",
        answer:
          "Dans « Comptes », lisez le motif, écrivez une note, puis marquez le signalement comme traité ou rejeté. Le compte n’est jamais suspendu automatiquement\u00a0: c’est à vous de le décider.",
      },
      {
        question: "Pourquoi ne puis-je pas supprimer une compétence\u00a0?",
        answer:
          "Une compétence utilisée par un talent ou une mission ne peut pas être supprimée. Une zone n’est jamais supprimée\u00a0: « Retirer » la désactive.",
      },
      {
        question: "Mes actions sont-elles enregistrées\u00a0?",
        answer:
          "Oui. Chaque modification est notée avec son auteur, sa date et l’élément concerné. Le contenu de vos notes n’est pas copié dans ce journal.",
      },
    ],
  },
  {
    title: "Missions",
    items: [
      {
        question: "Comment se passe le paiement\u00a0?",
        answer:
          "Le montant affiché est une estimation\u00a0: durée en heures × tarif horaire. Le règlement se fait directement entre le client et le talent.",
      },
      {
        question: "Comment valider une mission\u00a0?",
        answer:
          "Sur place, le client scanne le QR code du talent au début et à la fin. À distance, on saisit un code PIN.",
      },
      {
        question: "Que se passe-t-il en cas d’annulation\u00a0?",
        answer:
          "Si un talent annule à moins de 12 h du début, cela compte dans son score de fiabilité.",
      },
      {
        question: "Comment est calculée la fiabilité\u00a0?",
        answer: "Note des clients (50 %), ponctualité (30 %) et missions honorées (20 %).",
      },
    ],
  },
];
