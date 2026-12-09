import type { Profile } from "@borlaman/shared";

/** The name the database gives an account created without one (e.g. by phone sign-up). */
export const PLACEHOLDER_NAME = "Borlaman User";

/**
 * A resident can book pickups once we know their name, a number the collector
 * can call (Google sign-ups don't come with one) and where to collect from.
 */
export function isProfileComplete(profile: Profile) {
  const name = profile.full_name?.trim();
  return Boolean(name && name !== PLACEHOLDER_NAME && profile.phone?.trim() && profile.address?.street?.trim());
}

export { formatPhone } from "./phone";
