import type { EmailTemplate } from "../types";
import { muted, primaryButton } from "./styles";

type PreviewProps = { template: EmailTemplate };

function EmailPreview({ template }: PreviewProps) {
  return (
    <section
      aria-label={`Aperçu : ${template.name}`}
      aria-live="polite"
      className="overflow-hidden rounded-2xl border border-[#dfe4ee] bg-white wrap-anywhere"
    >
      <div className="border-b border-[#dfe4ee] px-6 py-4">
        <b>{template.subject}</b>
        <p className={muted}>
          {template.sender}, à : {template.recipient}
        </p>
      </div>
      <div className="grid justify-items-start gap-4 bg-[#fbf6ea] px-6 py-8">
        <p className="text-lg font-bold text-[#2f5190]">{template.sender}</p>
        <h2 className="text-[26px] leading-tight font-bold">{template.subject}</h2>
        <p>{template.body}</p>
        {/* Simple image du bouton de l'e-mail : il n'ouvre rien ici. */}
        <span className={`${primaryButton} pointer-events-none`}>
          <span className="sr-only">Bouton de l’e-mail : </span>
          {template.action}
        </span>
        <p className={muted}>{template.footer}</p>
      </div>
    </section>
  );
}

type Props = {
  templates: EmailTemplate[];
  /** Null : le premier modèle est affiché. */
  selectedKey: string | null;
  onSelect: (key: string) => void;
};

export function EmailBrowser({ templates, selectedKey, onSelect }: Props) {
  const selected = templates.find((template) => template.key === selectedKey) ?? templates[0];
  if (!selected) return <p className={muted}>Aucun modèle.</p>;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
      <nav aria-label="Modèles d’e-mails">
        <ul className="flex flex-wrap gap-1 lg:grid">
          {templates.map((template) => {
            const isSelected = template === selected;
            return (
              <li key={template.key}>
                <button
                  type="button"
                  aria-current={isSelected ? "true" : undefined}
                  className={`min-h-11 cursor-pointer rounded-[10px] px-3.5 text-left lg:w-full ${
                    isSelected
                      ? "bg-[#e6eaf3] font-bold text-[#2f5190]"
                      : "text-[#56617b] hover:bg-[#e6eaf3]"
                  }`}
                  onClick={() => onSelect(template.key)}
                >
                  {template.name}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <EmailPreview template={selected} />
    </div>
  );
}
