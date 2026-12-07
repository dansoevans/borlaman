"use client";

import { signIn } from "@borlaman/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AuthLayout } from "../../components/AuthLayout";
import { Button, Field, Input, Notice } from "../../components/ui";
import { useAdmin } from "../../lib/admin";
import { supabase } from "../../lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const { state } = useAdmin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  useEffect(() => {
    if (state.status === "ready" || state.status === "forbidden") router.replace("/dashboard");
  }, [state.status, router]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);
    const { error: signInError } = await signIn(supabase, email.trim().toLowerCase(), password);
    setLoading(false);
    if (signInError) setError(/confirm/i.test(signInError.message) ? "Confirm your email first: open the link we sent you." : "Email or password is incorrect.");
  }

  async function forgotPassword() {
    const target = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(target)) return setError("Enter your email above first, then choose Forgot password.");
    setSendingReset(true);
    setError(null);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(target, { redirectTo: `${window.location.origin}/reset-password` });
    setSendingReset(false);
    if (resetError) return setError(resetError.message);
    setInfo(`If ${target} has an admin account, a reset link is on its way.`);
  }

  return (
    <AuthLayout title="Sign in" subtitle="Use the email and password of your admin account.">
      {error ? <Notice>{error}</Notice> : null}
      {info ? <Notice tone="success">{info}</Notice> : null}
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email">
          <Input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </Field>
        <Field label="Password">
          <Input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Sign in
        </Button>
      </form>
      <div className="flex items-center justify-between text-sm">
        <button type="button" onClick={forgotPassword} disabled={sendingReset} className="font-medium text-stone-600 hover:text-stone-900 disabled:opacity-50">
          {sendingReset ? "Sending…" : "Forgot password?"}
        </button>
        <Link href="/join" className="font-semibold text-emerald-700 hover:underline">
          Have an invite code?
        </Link>
      </div>
    </AuthLayout>
  );
}
