/**
 * A per-subscription topic for postgres_changes channels. supabase.channel()
 * hands back the existing channel when a topic is reused, so two screens
 * watching the same rows (Home and Route, say) would collide and throw.
 * Presence/broadcast channels must keep a shared topic and don't use this.
 */
export function channelName(base: string): string {
  return `${base}:${Math.random().toString(36).slice(2, 10)}`;
}
