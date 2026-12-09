"use client";

import { Loader2, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Shell } from "../../components/Shell";
import { Button, Card } from "../../components/ui";
import { useAdmin } from "../../lib/admin";

/** Only signed-in business admins get past this point. */
export default function ConsoleLayout({ children }: { children: ReactNode }) {
  const { state, signOut } = useAdmin();
  const router = useRouter();

  useEffect(() => {
    if (state.status === "signed_out") router.replace("/login");
  }, [state.status, router]);

  if (state.status === "ready") return <Shell>{children}</Shell>;

  if (state.status === "forbidden") {
    return (
      <div className="grid min-h-screen place-items-center bg-[#F7F7F5] px-6">
        <Card className="w-full max-w-md p-8 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
            <ShieldAlert size={22} />
          </span>
          <h1 className="mt-4 text-xl font-bold text-stone-900">No admin access</h1>
          <p className="mt-2 text-stone-500">{state.reason}</p>
          <Button className="mt-6 w-full" variant="secondary" onClick={() => void signOut()}>
            Sign in with another account
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="grid min-h-screen place-items-center bg-[#F7F7F5]">
      <Loader2 className="animate-spin text-emerald-700" size={28} />
    </div>
  );
}
