"use client";

import { acceptInvite } from "@borlaman/shared";
import { CheckCircle2, Smartphone } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { AuthLayout } from "../../components/AuthLayout";
import { Button, Field, Input, Notice } from "../../components/ui";
import { supabase } from "../../lib/supabase";

function JoinForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState((params.get("code") ?? "").toUpperCase());
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [collectorDone, setCollectorDone] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Enter the email address the invite was sent to.");
    if (!/^[0-9A-Fa-f]{10}$/.test(code.trim())) return setError("The invite code is 10 letters and numbers.");
    if (password.length < 8) return setError("Use a password of at least 8 characters.");
    if (password !== confirm) return setError("The two passwords don't match.");

    setLoading(true);
    setError(null);
    try {
      // Check first, so a collector isn't signed in to the admin site.
      const { data: invites } = await supabase.rpc("check_member_invite", { invite_email: email.trim(), invite_code: code.trim() });
      const invite = (invites as Array<{ role: string; business_name: string }> | null)?.[0];
      if (!invite) throw new Error("This invite code doesn't match this email, or it has expired or been cancelled.");

      const isAdmin = invite.role === "business_admin";
      const result = await acceptInvite(supabase, { email, code, password, fullName }, isAdmin);
      if (isAdmin) router.replace("/dashboard");
      else setCollectorDone(result.businessName);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not set up your account. Try again.");
    } finally {
      setLoading(false);
    }
  }

  if (collectorDone) {
    return (
      <AuthLayout title="You're all set" subtitle={`Your collector account with ${collectorDone} is ready.`}>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
          <CheckCircle2 className="text-emerald-700" size={22} />
          <p className="mt-3 font-semibold">You're already verified.</p>
          <p className="mt-1 flex gap-2 text-sm leading-relaxed">
            <Smartphone size={16} className="mt-0.5 shrink-0" />
            Open the Borlaman Collector app and sign in with {email.trim().toLowerCase()} and the password you just chose.
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Accept your invite" subtitle="Set up your account with the code your business admin gave you.">
      {error ? <Notice>{error}</Notice> : null}
      <form onSubmit={submit} className="space-y-4">
        <Field label="Invite code">
          <Input
            required
            autoComplete="off"
            maxLength={10}
            className="font-mono uppercase tracking-[0.25em]"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/[^0-9a-f]/gi, "").toUpperCase())}
          />
        </Field>
        <Field label="Email" hint="The address the invite was made for.">
          <Input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </Field>
        <Field label="Your name" hint="Leave blank to keep the name on the invite.">
          <Input autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} />
        </Field>
        <Field label="Password" hint="At least 8 characters.">
          <Input type="password" autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
        </Field>
        <Field label="Confirm password">
          <Input type="password" autoComplete="new-password" required value={confirm} onChange={(event) => setConfirm(event.target.value)} />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Create account
        </Button>
      </form>
      <p className="text-center text-sm text-stone-500">
        Already set up?{" "}
        <Link href="/login" className="font-semibold text-emerald-700 hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}

export default function JoinPage() {
  return (
    <Suspense>
      <JoinForm />
    </Suspense>
  );
}
