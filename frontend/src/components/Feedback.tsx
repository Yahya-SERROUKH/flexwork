import type { ReactNode } from "react";
import { Button } from "./Button";
import Card from "./Card";
import Icon from "./Icon";

export function Loading({ label = "Chargement…" }: { label?: string }) {
  return (
    <p role="status" className="py-10 text-center text-muted">
      {label}
    </p>
  );
}

export function ErrorMessage({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card className="grid justify-items-start gap-4">
      <p role="alert">{message}</p>
      {onRetry && (
        <Button variant="outline" onClick={onRetry}>
          Réessayer
        </Button>
      )}
    </Card>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Card className="grid justify-items-start gap-3">
      <h2 className="text-xl font-bold">{title}</h2>
      {children}
    </Card>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-peach-soft px-4 py-3.5">
      <Icon name="warn" className="mt-px size-5 text-danger" />
      <div>{children}</div>
    </div>
  );
}
