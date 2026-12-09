"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AuthLayout } from "../../components/AuthLayout";
import { Button, Field, Input, Notice } from "../../components/ui";
import { supabase } from "../../lib/supabase";

/** Where the reset link from "Forgot password?" lands. Supabase signs the person in from the link first. */
export default function ResetPasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(async () => {
      const { data } = await supabase.auth.getSession();
      setReady(Boolean(data.session));
    }, 400);
    return () => clearTimeout(timer);
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (password.length < 8) return setError("Use a password of at least 8 characters.");
    if (password !== confirm) return setError("The two passwords don't match.");
    setLoading(true);
    setError(null);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (updateError) return setError(updateError.message);
    router.replace("/dashboard");
  }

  if (ready === false) {
    return (
      <AuthLayout title="Link expired" subtitle="This reset link is no longer valid.">
        <p className="text-stone-600">
          Go back to{" "}
          <Link href="/login" className="font-semibold text-emerald-700 hover:underline">
            sign in
          </Link>{" "}
          and choose Forgot password to get a new one.
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Choose a new password" subtitle="You'll use it to sign in from now on.">
      {error ? <Notice>{error}</Notice> : null}
      <form onSubmit={submit} className="space-y-4">
        <Field label="New password" hint="At least 8 characters.">
          <Input type="password" autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
        </Field>
        <Field label="Confirm password">
          <Input type="password" autoComplete="new-password" required value={confirm} onChange={(event) => setConfirm(event.target.value)} />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={loading} disabled={ready === null}>
          Save password
        </Button>
      </form>
    </AuthLayout>
  );
}
