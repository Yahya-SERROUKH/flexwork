import { useState } from "react";
import type { FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { errorMessage } from "../../../api/client";
import { Button } from "../../../components/Button";
import Card from "../../../components/Card";
import { Loading } from "../../../components/Feedback";
import Hero from "../../../components/Hero";
import { Input } from "../../../components/Input";
import Logo from "../../../components/Logo";
import PageTitle from "../../../components/PageTitle";
import { useAuth } from "../../../hooks/useAuth";
import type { UserRole } from "../types";

const HOME_BY_ROLE: Record<UserRole, string> = {
  client: "/client/recherche",
  talent: "/talents",
  admin: "/admin",
};

export default function LoginPage() {
  const { user, login } = useAuth();
  const location = useLocation();
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (user === undefined) return <Loading />;
  if (user) {
    // Page demandée avant la connexion, transmise par ProtectedRoute.
    const requested = (location.state as { from?: string } | null)?.from;
    const destination = requested?.startsWith(`/${user.role}/`)
      ? requested
      : HOME_BY_ROLE[user.role];
    return <Navigate to={destination} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setIsSubmitting(true);
    try {
      await login(String(form.get("email")), String(form.get("password")));
    } catch (failure) {
      setError(errorMessage(failure));
      setIsSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen gap-6 p-4 lg:grid-cols-2 lg:p-6">
      <Hero className="grid content-between gap-10 lg:p-12">
        <Logo className="w-36" />
        <p className="max-w-[12ch] text-[34px] leading-[1.05] font-extrabold tracking-tight sm:text-[56px]">
          Le bon talent, libre au bon moment.
        </p>
      </Hero>
      <Card className="w-full max-w-[440px] self-center justify-self-center">
        <form onSubmit={(event) => void handleSubmit(event)} className="grid gap-[18px]">
          <PageTitle>Se connecter</PageTitle>
          <Input label="E-mail" name="email" type="email" autoComplete="username" required />
          <Input
            label="Mot de passe"
            name="password"
            type="password"
            autoComplete="current-password"
            maxLength={128}
            required
          />
          {error && (
            <p role="alert" className="text-danger-ink">
              {error}
            </p>
          )}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Connexion…" : "Se connecter"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
