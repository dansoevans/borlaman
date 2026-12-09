import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { friendlyAuthError } from "./authErrors";
import { supabase } from "./supabase";

// Closes the sign-in popup if the app was opened on the web with a redirect.
WebBrowser.maybeCompleteAuthSession();

/** Where Google sends people back to. The (auth)/auth-callback screen also lives here. */
const REDIRECT_PATH = "auth-callback";

export type GoogleSignInResult =
  | { status: "signed-in" }
  | { status: "cancelled" }
  | { status: "error"; title: string; message: string };

/** Reads the query and fragment parameters of a redirect URL. */
function readParams(url: string) {
  const params: Record<string, string> = {};
  const [beforeHash = "", hash = ""] = url.split("#");
  const query = beforeHash.split("?")[1] ?? "";
  for (const part of [query, hash]) {
    for (const pair of part.split("&")) {
      const [key, value = ""] = pair.split("=");
      if (key) params[decodeURIComponent(key)] = decodeURIComponent(value.replace(/\+/g, " "));
    }
  }
  return params;
}

/**
 * The address Google sends people back to. Builds use borlaman://auth-callback.
 * Expo Go on a phone uses the computer's Wi-Fi IP (exp://172.20.61.5:8081/…), and
 * Supabase turns down return addresses whose host is a bare IP (other than 127.x),
 * so give that IP a hostname: 172-20-61-5.nip.io resolves to 172.20.61.5.
 */
function redirectUrl() {
  return Linking.createURL(REDIRECT_PATH).replace(/^exp:\/\/(\d{1,3}(?:\.\d{1,3}){3})(?=[:/])/, (match, ip: string) =>
    ip.startsWith("127.") ? match : `exp://${ip.replace(/\./g, "-")}.nip.io`
  );
}

/** Checks the project has Google switched on, so we don't open a browser onto an error page. */
async function googleEnabled() {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return false;
  try {
    const response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
    const settings = (await response.json()) as { external?: Record<string, boolean> };
    return Boolean(settings.external?.google);
  } catch {
    // Offline or blocked: let the browser show what's wrong.
    return true;
  }
}

/**
 * Finishes a Google sign-in from the parameters Supabase redirected back with.
 * Safe to run twice for the same redirect (Android delivers it to both the
 * login screen and the callback screen): the second run finds the session.
 */
export async function completeGoogleSignIn(params: Record<string, string | undefined>): Promise<GoogleSignInResult> {
  if (params.error) {
    if (params.error === "access_denied") return { status: "cancelled" };
    return { status: "error", ...friendlyAuthError({ message: `${params.error} ${params.error_description ?? ""}` }, "google") };
  }

  if (!params.code) return { status: "error", ...friendlyAuthError(null, "google") };

  const { error } = await supabase.auth.exchangeCodeForSession(params.code);
  if (!error) return { status: "signed-in" };

  const { data } = await supabase.auth.getSession();
  if (data.session) return { status: "signed-in" };
  return { status: "error", ...friendlyAuthError(error, "google") };
}

/** Opens Google's account picker in a secure browser sheet and signs the resident in. */
export async function continueWithGoogle(): Promise<GoogleSignInResult> {
  if (!(await googleEnabled())) {
    return { status: "error", title: "Google sign-in is unavailable", message: "It isn't switched on yet. Please use your phone number for now." };
  }

  const redirectTo = redirectUrl();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: "select_account" } }
  });
  if (error || !data.url) return { status: "error", ...friendlyAuthError(error, "google") };

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== "success") return { status: "cancelled" };
  return completeGoogleSignIn(readParams(result.url));
}
