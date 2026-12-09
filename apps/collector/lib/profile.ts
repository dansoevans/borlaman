import type { Profile } from "@borlaman/shared";

/** A collector can take jobs once residents can reach them and we know where they work. */
export function isProfileComplete(profile: Profile) {
  return Boolean(profile.phone?.trim() && profile.address?.city?.trim());
}
