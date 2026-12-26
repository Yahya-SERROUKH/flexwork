import { useState } from "react";
import { formatDate, REPORT_STATUS_LABELS } from "../labels";
import type { Report, ReportDecision } from "../types";
import { ReportForm } from "./ReportForm";
import { grayTag, greenTag, muted, redTag, secondaryButton } from "./styles";

const STATUS_TAGS = { en_attente: redTag, traite: greenTag, rejete: grayTag };

type Props = {
  report: Report;
  busy: boolean;
  /** Renvoie vrai si le signalement est clos. */
  onClose: (decision: ReportDecision) => Promise<boolean>;
};

export function ReportItem({ report, busy, onClose }: Props) {
  const [open, setOpen] = useState(false);
  const pending = report.status === "en_attente";

  return (
    <article className="grid gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 basis-60 wrap-anywhere">
          <h3 className="inline font-bold">{report.reported_user.name}</h3>{" "}
          <span className={STATUS_TAGS[report.status]}>{REPORT_STATUS_LABELS[report.status]}</span>
          <p className={muted}>
            Signalé par {report.reporter.name} le {formatDate(report.created_at)}
          </p>
          <p className="mt-1 whitespace-pre-line">{report.reason}</p>
          {report.admin_note && (
            <p className="mt-1 text-sm whitespace-pre-line">
              <b>Note :</b> {report.admin_note}
            </p>
          )}
          {report.resolved_at && (
            <p className={muted}>
              Clos le {formatDate(report.resolved_at)}
              {report.handled_by && ` par ${report.handled_by.name}`}
            </p>
          )}
        </div>
        {pending && !open && (
          <button
            type="button"
            className={secondaryButton}
            aria-label={`Traiter le signalement de ${report.reported_user.name}`}
            onClick={() => setOpen(true)}
          >
            Traiter
          </button>
        )}
      </div>
      {pending && open && (
        <ReportForm
          busy={busy}
          onSubmit={async (decision) => {
            if (await onClose(decision)) setOpen(false);
          }}
          onCancel={() => setOpen(false)}
        />
      )}
    </article>
  );
}
