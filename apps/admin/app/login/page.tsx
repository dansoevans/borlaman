"use client";

import { signIn } from "@borlaman/shared";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "../../lib/supabase";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    const { error: signInError } = await signIn(createClient(), email, password);
    setLoading(false);

    if (signInError) {
      setError(signInError.message);
      return;
    }

    router.push("/dashboard");
  }

  return (
    <main className="grid min-h-[calc(100vh-73px)] place-items-center px-6">
      <form onSubmit={handleSubmit} className="w-full max-w-md rounded-lg border border-stone-200 bg-white p-6">
        <div className="mb-6">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-700 text-xl font-bold text-white">B</div>
          <h1 className="text-2xl font-bold">Admin sign in</h1>
          <p className="mt-2 text-sm text-stone-600">Access Borlaman operations and analytics.</p>
        </div>
        <label className="block text-sm font-medium">
          Email
          <input className="mt-2 h-11 w-full rounded-md border border-stone-300 px-3" value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="mt-4 block text-sm font-medium">
          Password
          <input className="mt-2 h-11 w-full rounded-md border border-stone-300 px-3" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        {error ? <p className="mt-4 text-sm text-rose-600">{error}</p> : null}
        <button className="mt-6 h-11 w-full rounded-md bg-emerald-700 px-4 font-semibold text-white disabled:opacity-60" disabled={loading}>
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </main>
  );
}
