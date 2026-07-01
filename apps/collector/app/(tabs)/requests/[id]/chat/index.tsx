import { getMessages, sendMessage, subscribeToMessages, type ChatMessage } from "@borlaman/shared";
import { Button, Input } from "@borlaman/ui";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { supabase } from "../../../../../lib/supabase";

export default function CollectorChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [content, setContent] = useState("");
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  useEffect(() => {
    if (!id) return;
    void getMessages(supabase, id).then(({ data }) => setMessages((data ?? []) as ChatMessage[]));
    const channel = subscribeToMessages(supabase, id, (message) => {
      setMessages((current) => [...current, message]);
    });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [id]);

  async function handleSend() {
    if (!id || !userId || !content.trim()) return;
    const nextContent = content.trim();
    setContent("");
    await sendMessage(supabase, { request_id: id, sender_id: userId, content: nextContent });
  }

  return (
    <View className="flex-1 bg-stone-50 px-5 pt-16 dark:bg-slate-950">
      <Text className="text-2xl font-bold text-stone-950 dark:text-slate-50">Chat</Text>
      <ScrollView className="mt-4 flex-1" contentContainerClassName="gap-2 pb-4">
        {messages.map((message) => {
          const mine = message.sender_id === userId;
          return (
            <View key={message.id} className={`max-w-[85%] rounded-xl px-4 py-3 ${mine ? "self-end bg-emerald-600" : "self-start bg-white dark:bg-slate-900"}`}>
              <Text className={mine ? "text-white" : "text-stone-950 dark:text-slate-50"}>{message.content}</Text>
            </View>
          );
        })}
      </ScrollView>
      <View className="gap-3 pb-5">
        <Input label="Message" value={content} onChangeText={setContent} />
        <Button onPress={handleSend}>Send</Button>
      </View>
    </View>
  );
}
