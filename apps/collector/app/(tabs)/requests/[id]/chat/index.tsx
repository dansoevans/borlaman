import { getMessages, sendMessage, subscribeToMessages, type ChatMessage } from "@borlaman/shared";
import { EmptyState, Screen, ScreenHeader, SkeletonList, colors } from "@borlaman/ui";
import { router, useLocalSearchParams } from "expo-router";
import { MessageCircle, SendHorizontal } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance } from "react-native";
import { supabase } from "../../../../../lib/supabase";

function addMessage(list: ChatMessage[], message: ChatMessage) {
  if (list.some((item) => item.id === message.id)) return list;
  return [...list, message].sort((a, b) => a.created_at.localeCompare(b.created_at));
}

function timeLabel(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [content, setContent] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    void getMessages(supabase, id).then(({ data, error: loadError }) => {
      if (loadError) setError("Messages couldn't be loaded.");
      setMessages(((data ?? []) as ChatMessage[]).reduce(addMessage, []));
      setLoading(false);
    });
    const channel = subscribeToMessages(supabase, id, (message) => {
      setMessages((current) => addMessage(current, message));
    });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [id]);

  function goBack() {
    if (router.canGoBack()) router.back();
    else if (id) router.replace(`/(tabs)/requests/${id}`);
  }

  async function handleSend() {
    const text = content.trim();
    if (!id || !userId || !text || sending) return;
    setSending(true);
    setError(null);
    let sent: ChatMessage | null = null;
    let sendError: unknown = null;
    try {
      const result = await sendMessage(supabase, { request_id: id, sender_id: userId, content: text });
      sent = result.data as ChatMessage | null;
      sendError = result.error;
    } catch (caught) {
      sendError = caught;
    }
    setSending(false);
    if (sendError) {
      setError("Message not sent. Check your connection and try again.");
      return;
    }
    setContent("");
    if (sent) setMessages((current) => addMessage(current, sent));
  }

  const canSend = Boolean(content.trim()) && !sending;

  return (
    <Screen
      scroll={false}
      keyboard
      footer={
        <View>
          {error ? <Text className="pb-2 text-[13px] text-rose-600 dark:text-rose-300">{error}</Text> : null}
          <View className="flex-row items-end gap-2">
            <TextInput
              className="max-h-32 min-h-11 flex-1 rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-base text-stone-900 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-50"
              placeholder="Write a message"
              placeholderTextColor={colors.textSubtle}
              multiline
              value={content}
              onChangeText={setContent}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send message"
              disabled={!canSend}
              onPress={handleSend}
              className={`h-11 w-11 items-center justify-center rounded-full ${canSend ? "bg-emerald-700 active:bg-emerald-800" : "bg-stone-200 dark:bg-stone-700"}`}
            >
              <SendHorizontal size={20} color={canSend ? colors.white : colors.textSubtle} />
            </Pressable>
          </View>
        </View>
      }
    >
      <ScreenHeader title="Messages" subtitle="Chat with the resident" onBack={goBack} />
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="gap-2 pb-4"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {loading ? <SkeletonList /> : null}
        {!loading && messages.length === 0 ? (
          <EmptyState icon={MessageCircle} title="No messages yet" body="Let the resident know when you're on your way." />
        ) : null}
        {messages.map((message) => {
          const mine = message.sender_id === userId;
          return (
            <View
              key={message.id}
              className={`max-w-[85%] rounded-2xl px-4 py-3 ${mine ? "self-end rounded-br-md bg-emerald-700" : "self-start rounded-bl-md border border-stone-200/70 bg-white dark:border-stone-800 dark:bg-stone-900"}`}
            >
              <Text className={`text-[15px] leading-5 ${mine ? "text-white" : "text-stone-900 dark:text-stone-50"}`}>{message.content}</Text>
              <Text className={`mt-1 text-[11px] ${mine ? "text-emerald-100" : "text-stone-400 dark:text-stone-500"}`}>
                {timeLabel(message.created_at)}
              </Text>
            </View>
          );
        })}
      </ScrollView>
    </Screen>
  );
}
