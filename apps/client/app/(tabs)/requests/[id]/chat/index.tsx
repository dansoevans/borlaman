import { getMessages, getRequestCollector, sendMessage, subscribeToMessages, type ChatMessage } from "@borlaman/shared";
import { Banner, EmptyState, Screen, ScreenHeader, SkeletonList, colors } from "@borlaman/ui";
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

function dayLabel(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [content, setContent] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [collectorName, setCollectorName] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    void getRequestCollector(supabase, id).then(({ data }) => setCollectorName(data?.full_name ?? null));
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
    else router.replace("/(tabs)/history");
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

  const composer = (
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
        className={`h-11 w-11 items-center justify-center rounded-full ${canSend ? "bg-emerald-700" : "bg-stone-200 dark:bg-stone-700"}`}
      >
        <SendHorizontal size={20} color={canSend ? colors.white : colors.textSubtle} />
      </Pressable>
    </View>
  );

  return (
    <Screen scroll={false} keyboard footer={composer}>
      <ScreenHeader title={collectorName ?? "Messages"} subtitle={collectorName ? "Your collector" : undefined} onBack={goBack} />
      {error ? <Banner tone="danger" className="mb-3" body={error} /> : null}
      {loading ? (
        <SkeletonList count={3} />
      ) : (
        <ScrollView
          ref={scrollRef}
          className="-mx-5 flex-1"
          contentContainerClassName="gap-2 px-5 pb-4"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.length === 0 ? (
            <EmptyState icon={MessageCircle} title="No messages yet" body="Ask about timing, access or where your bins are." />
          ) : null}
          {messages.map((message, index) => {
            const mine = message.sender_id === userId;
            const previous = messages[index - 1];
            const newDay = !previous || dayLabel(previous.created_at) !== dayLabel(message.created_at);
            return (
              <View key={message.id}>
                {newDay ? (
                  <Text className="my-2 self-center rounded-full bg-stone-200/70 px-3 py-1 text-xs font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                    {dayLabel(message.created_at)}
                  </Text>
                ) : null}
                <View
                  className={`max-w-[82%] rounded-3xl px-4 py-2.5 ${
                    mine ? "self-end rounded-br-md bg-emerald-700" : "self-start rounded-bl-md bg-white dark:bg-stone-900"
                  }`}
                >
                  <Text className={`text-[15px] leading-5 ${mine ? "text-white" : "text-stone-900 dark:text-stone-50"}`}>{message.content}</Text>
                  <Text className={`mt-1 self-end text-[11px] ${mine ? "text-emerald-100" : "text-stone-400"}`}>{timeLabel(message.created_at)}</Text>
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}
    </Screen>
  );
}
