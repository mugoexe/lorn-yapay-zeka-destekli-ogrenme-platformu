"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Mail, User as UserIcon } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { loginUserAction, registerUserAction } from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const result = await loginUserAction({ email, password });
    setPending(false);

    if (!result.ok) {
      setError(result.error ?? "Giriş yapılamadı.");
      return;
    }

    router.push("/library");
    router.refresh();
  }

  return (
    <Card className="mx-auto w-full max-w-md bg-surface-elevated">
      <CardHeader>
        <CardTitle className="text-2xl font-extrabold">{tr.auth.loginTitle}</CardTitle>
        <CardDescription>{tr.auth.loginSubtitle}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-status-repeat/40 bg-status-repeat/15 px-4 py-3 text-sm text-status-repeat"
            >
              {error}
            </div>
          ) : null}

          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
              <Mail className="h-3.5 w-3.5" />
              {tr.auth.emailLabel}
            </span>
            <Input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={tr.auth.emailPlaceholder}
            />
          </label>

          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
              <Lock className="h-3.5 w-3.5" />
              {tr.auth.passwordLabel}
            </span>
            <Input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </label>

          <Button type="submit" variant="primary" className="w-full" disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {pending ? tr.auth.submitting : tr.auth.loginSubmit}
          </Button>
        </form>

        <div className="rounded-xl border border-line bg-card/60 p-3 text-xs text-ink-muted">
          <p className="font-semibold text-ink">{tr.auth.demoHintTitle}</p>
          <button
            type="button"
            onClick={() => {
              setEmail("ogrenci@lorn.edu.tr");
              setPassword("Lorn2026!");
            }}
            className="mt-1 block text-left text-accent hover:underline"
          >
            Öğrenci: {tr.auth.demoStudent}
          </button>
          <button
            type="button"
            onClick={() => {
              setEmail("celal.demir@lorn.edu.tr");
              setPassword("Lorn2026!");
            }}
            className="mt-0.5 block text-left text-accent hover:underline"
          >
            Eğitmen: {tr.auth.demoInstructor}
          </button>
        </div>

        <p className="text-center text-sm text-ink-muted">
          {tr.auth.noAccount}{" "}
          <Link href="/register" className="font-semibold text-accent hover:underline">
            {tr.topbar.registerBtn}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [role, setRole] = React.useState<"STUDENT" | "INSTRUCTOR">("STUDENT");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);

    const reg = await registerUserAction({ name, email, password, role });
    if (!reg.ok) {
      setPending(false);
      setError(reg.error ?? "Kayıt oluşturulamadı.");
      return;
    }

    const login = await loginUserAction({ email, password });
    setPending(false);
    if (!login.ok) {
      router.push("/login");
      return;
    }

    router.push("/library");
    router.refresh();
  }

  return (
    <Card className="mx-auto w-full max-w-md bg-surface-elevated">
      <CardHeader>
        <CardTitle className="text-2xl font-extrabold">{tr.auth.registerTitle}</CardTitle>
        <CardDescription>{tr.auth.registerSubtitle}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-status-repeat/40 bg-status-repeat/15 px-4 py-3 text-sm text-status-repeat"
            >
              {error}
            </div>
          ) : null}

          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
              <UserIcon className="h-3.5 w-3.5" />
              {tr.auth.nameLabel}
            </span>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={tr.auth.namePlaceholder}
            />
          </label>

          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
              <Mail className="h-3.5 w-3.5" />
              {tr.auth.emailLabel}
            </span>
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={tr.auth.emailPlaceholder}
            />
          </label>

          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
              <Lock className="h-3.5 w-3.5" />
              {tr.auth.passwordLabel}
            </span>
            <Input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={tr.auth.passwordPlaceholder}
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-ink-muted">{tr.auth.roleLabel}</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as "STUDENT" | "INSTRUCTOR")}
              className="flex min-h-[44px] w-full rounded-xl border border-line bg-card px-4 py-2 text-sm text-ink"
            >
              <option value="STUDENT">{tr.auth.roleStudent}</option>
              <option value="INSTRUCTOR">{tr.auth.roleInstructor}</option>
            </select>
          </label>

          <Button type="submit" variant="primary" className="w-full" disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {pending ? tr.auth.submitting : tr.auth.registerSubmit}
          </Button>
        </form>

        <p className="text-center text-sm text-ink-muted">
          {tr.auth.hasAccount}{" "}
          <Link href="/login" className="font-semibold text-accent hover:underline">
            {tr.topbar.loginBtn}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

