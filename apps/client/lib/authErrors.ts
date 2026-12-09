/** What a sign-in error means for the person, with a short title and what to do next. */
export interface FriendlyError {
  title: string;
  message: string;
}

type AuthLikeError = { message?: string; code?: string | undefined; status?: number | undefined } | null | undefined;

type Step = "send-code" | "verify-code" | "google" | "save-profile";

const fallback: Record<Step, FriendlyError> = {
  "send-code": { title: "We couldn't send your code", message: "Something went wrong on our side. Please try again in a moment." },
  "verify-code": { title: "We couldn't check that code", message: "Something went wrong on our side. Please try again in a moment." },
  google: { title: "Google sign-in didn't finish", message: "Please try again, or use your phone number instead." },
  "save-profile": { title: "We couldn't save your details", message: "Something went wrong on our side. Please try again in a moment." }
};

/**
 * Turns Supabase Auth and network errors into plain-language messages. Every
 * message says what happened and what to do about it.
 */
export function friendlyAuthError(error: AuthLikeError, step: Step): FriendlyError {
  const text = `${error?.code ?? ""} ${error?.message ?? ""}`.toLowerCase();

  if (/network request failed|failed to fetch|fetch failed|network error|timed? ?out|load failed/.test(text)) {
    return { title: "You're offline", message: "We couldn't reach Borlaman. Check your internet connection and try again." };
  }

  const wait = /after (\d+) seconds?/.exec(text);
  if (wait) {
    return { title: "Please wait a moment", message: `For your security, you can ask for a new code in ${wait[1]} seconds.` };
  }
  if (error?.status === 429 || /rate limit|too many|over_sms_send_rate_limit|over_request_rate_limit/.test(text)) {
    return { title: "Too many attempts", message: "Please wait a few minutes before trying again." };
  }

  if (/otp_expired|token has expired|invalid otp|token.*invalid|invalid.*token/.test(text)) {
    return { title: "That code didn't work", message: "It's either wrong or has expired. Check your latest text, or tap Resend code for a new one." };
  }

  if (/phone_provider_disabled|unsupported phone provider|phone signups are disabled|sms provider/.test(text)) {
    return { title: "Phone sign-in is unavailable", message: "Text messages aren't working right now. Please continue with Google instead." };
  }
  if (/sms_send_failed|error sending (sms|confirmation)|could not send|unable to send/.test(text)) {
    return {
      title: "We couldn't text that number",
      message: "Check the country and number are right and that the phone can receive SMS. You can also continue with Google."
    };
  }
  if (/invalid phone|phone_number_invalid|validation_failed.*phone|phone.*(format|invalid)/.test(text)) {
    return { title: "Check your number", message: "That phone number doesn't look right. Check the country and number, then try again." };
  }

  if (/signups? not allowed|signup_disabled/.test(text)) {
    return { title: "Sign-ups are paused", message: "We aren't taking new accounts right now. Please check back soon." };
  }
  if (/user_banned|banned/.test(text)) {
    return { title: "Account suspended", message: "This account can't sign in. Contact Borlaman support if you think this is a mistake." };
  }
  if (/session_not_found|refresh_token|jwt expired|not authenticated/.test(text)) {
    return { title: "Your session ended", message: "Please sign in again to continue." };
  }
  if (/flow_state|code verifier|pkce|bad_code_verifier|invalid_grant/.test(text)) {
    return { title: "Google sign-in timed out", message: "Please tap Continue with Google again and finish in one go." };
  }

  return fallback[step];
}
