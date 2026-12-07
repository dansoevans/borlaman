import type { Profile } from "@borlaman/shared";

/** The name the database gives an account created without one (e.g. by phone sign-up). */
export const PLACEHOLDER_NAME = "Borlaman User";

/** A resident can book pickups once we know their name and where to collect from. */
export function isProfileComplete(profile: Profile) {
  const name = profile.full_name?.trim();
  return Boolean(name && name !== PLACEHOLDER_NAME && profile.address?.street?.trim());
}
