import { countryByIso, countryForDigits, type Country } from "./countries";

export type PhoneCheck = { ok: true; e164: string } | { ok: false; message: string };

// Countries whose numbers keep their leading 0 after the calling code.
const keepsLeadingZero = new Set(["IT", "VA", "SM", "CI"]);

/**
 * Turns what someone typed into an international (E.164) number for the
 * chosen country, or explains what's wrong with it. A number typed with its
 * own "+code" is taken as is.
 */
export function checkPhone(input: string, country: Country): PhoneCheck {
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return { ok: false, message: "Enter your phone number." };
  if (/[a-z]/i.test(trimmed)) return { ok: false, message: "A phone number can only contain digits." };

  let full: string;
  if (trimmed.startsWith("+")) full = digits;
  else if (trimmed.startsWith("00")) full = digits.slice(2);
  else {
    const national = keepsLeadingZero.has(country.iso) ? digits : digits.replace(/^0+/, "");
    // People often type the code without the "+" (e.g. 233 24…); don't double it.
    full = national.startsWith(country.dial) && national.length > country.dial.length + 7 ? national : `${country.dial}${national}`;
  }

  if (!countryForDigits(full)) return { ok: false, message: "That country code doesn't look right. Pick your country from the list." };
  if (full.length < 8) return { ok: false, message: "That number looks too short. Check it and try again." };
  if (full.length > 15) return { ok: false, message: "That number looks too long. Check it and try again." };
  return { ok: true, e164: `+${full}` };
}

/** "+233241234567" → "+233 24 123 4567"; other countries are grouped in threes and fours. */
export function formatPhone(phone: string | null | undefined) {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  const country = countryForDigits(digits);
  if (!country) return phone;
  const national = digits.slice(country.dial.length);
  const ghana = /^(\d{2})(\d{3})(\d{4})$/.exec(national);
  if (country.iso === "GH" && ghana) return `+233 ${ghana[1]} ${ghana[2]} ${ghana[3]}`;
  const groups = national.length > 7 ? [national.slice(0, -7), national.slice(-7, -4), national.slice(-4)] : [national.slice(0, -4), national.slice(-4)];
  return `+${country.dial} ${groups.filter(Boolean).join(" ")}`;
}

/** Splits a stored number back into its country and the rest, for editing. */
export function splitPhone(phone: string | null | undefined, fallbackIso: string) {
  const digits = (phone ?? "").replace(/\D/g, "");
  const country = digits ? countryForDigits(digits) : undefined;
  if (!country) return { country: countryByIso(fallbackIso), national: "" };
  return { country, national: digits.slice(country.dial.length) };
}
