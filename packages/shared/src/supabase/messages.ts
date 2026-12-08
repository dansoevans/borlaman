import type { SupabaseClient } from "@supabase/supabase-js";
import { sendMessageSchema, type SendMessageInput } from "../schemas/message";
import type { ChatMessage } from "../types/domain";
import { channelName } from "./channelName";

export function getMessages(supabase: SupabaseClient, requestId: string) {
  return supabase
    .from("messages")
    .select("*")
    .eq("request_id", requestId)
    .order("created_at", { ascending: true });
}

export function sendMessage(supabase: SupabaseClient, input: SendMessageInput) {
  const parsed = sendMessageSchema.parse(input);

  return supabase
    .from("messages")
    .insert(parsed)
    .select("*")
    .single();
}

export function subscribeToMessages(
  supabase: SupabaseClient,
  requestId: string,
  callback: (message: ChatMessage) => void
) {
  return supabase
    .channel(channelName(`messages:${requestId}`))
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `request_id=eq.${requestId}`
      },
      (payload) => callback(payload.new as ChatMessage)
    )
    .subscribe();
}
