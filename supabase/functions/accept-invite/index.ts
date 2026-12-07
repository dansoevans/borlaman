import { createClient } from "npm:@supabase/supabase-js@2";

// Turns an admin's invite into an email/password account.
//
// The invitee sends their email, the invite code, their name and the password
// they chose. The function checks the invite, then creates a confirmed account
// (no confirmation email is needed: holding the code proves the invite).
// handle_new_user gives the account the invited role and business and marks
// the invite used. The apps then sign in with the same email and password.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

function reply(body: Record<string, unknown>, status = 200) {
  return Response.json(body, { status, headers: corsHeaders });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  const body = await request.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const code = String(body?.code ?? "").trim().toUpperCase();
  const password = String(body?.password ?? "");
  const fullName = String(body?.fullName ?? "").trim();

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return reply({ error: "Enter a valid email address." }, 400);
  if (!/^[0-9A-F]{10}$/.test(code)) return reply({ error: "The invite code is 10 letters and numbers." }, 400);
  if (password.length < 8) return reply({ error: "Use a password of at least 8 characters." }, 400);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  const { data: invites, error: checkError } = await admin.rpc("check_member_invite", { invite_email: email, invite_code: code });
  if (checkError) return reply({ error: "Could not check the invite. Try again." }, 500);

  const invite = invites?.[0] as { role: string; full_name: string; business_name: string } | undefined;
  if (!invite) return reply({ error: "This invite code doesn't match this email, or it has expired or been cancelled." }, 400);

  const { error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName || invite.full_name, invite_code: code }
  });

  if (createError) {
    const taken = /already|registered|exists/i.test(createError.message);
    return reply({ error: taken ? "An account with this email already exists. Sign in instead." : createError.message }, taken ? 409 : 400);
  }

  return reply({ ok: true, role: invite.role, businessName: invite.business_name });
});
