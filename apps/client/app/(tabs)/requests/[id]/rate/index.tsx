import { getRequestById, getRequestCollector, submitRating, type AssignedCollector, type PickupRequest } from "@borlaman/shared";
import { Avatar, Body, Button, Caption, Card, Heading, Input, Screen, ScreenHeader, haptic, showToast } from "@borlaman/ui";
import { router, useLocalSearchParams } from "expo-router";
import { Star } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { supabase } from "../../../../../lib/supabase";

const ratingWords = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

export default function RatePickupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [request, setRequest] = useState<PickupRequest | null>(null);
  const [collector, setCollector] = useState<AssignedCollector | null>(null);
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    void getRequestById(supabase, id).then(({ data }) => setRequest(data as PickupRequest | null));
    void getRequestCollector(supabase, id).then(({ data }) => setCollector(data));
  }, [id]);

  function goBack() {
    if (router.canGoBack()) router.back();
    else if (id) router.replace(`/(tabs)/requests/${id}`);
    else router.replace("/(tabs)/history");
  }

  async function handleSubmit() {
    const { data: userData } = await supabase.auth.getUser();
    if (!request?.collector_id || !userData.user) {
      Alert.alert("Can't rate yet", "This pickup has no collector to rate.");
      return;
    }

    setLoading(true);
    try {
      const { error } = await submitRating(supabase, {
        request_id: request.id,
        from_user_id: userData.user.id,
        to_collector_id: request.collector_id,
        rating,
        review: review.trim()
      });
      if (error) {
        Alert.alert("Rating not saved", error.code === "23505" ? "You've already rated this pickup." : error.message);
        return;
      }
      haptic("success");
      showToast("Thanks for rating");
      goBack();
    } catch (error) {
      Alert.alert("Rating not saved", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen
      keyboard
      footer={
        <Button size="lg" loading={loading} disabled={!request} onPress={handleSubmit}>
          Submit rating
        </Button>
      }
    >
      <ScreenHeader title="Rate pickup" onBack={goBack} />

      <Card className="mb-4 items-center py-7">
        <Avatar name={collector?.full_name ?? "Collector"} uri={collector?.avatar_url ?? null} size={72} />
        <Heading className="mt-3">{collector?.full_name ?? "Your collector"}</Heading>
        <Caption className="mt-0.5">How was your pickup?</Caption>
        <View className="mt-5 flex-row gap-2">
          {[1, 2, 3, 4, 5].map((value) => (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityLabel={`${value} star${value > 1 ? "s" : ""}`}
              onPress={() => setRating(value)}
              hitSlop={6}
            >
              <Star size={40} color="#D97706" fill={rating >= value ? "#F59E0B" : "transparent"} />
            </Pressable>
          ))}
        </View>
        <Text className="mt-3 text-base font-semibold text-amber-700 dark:text-amber-300">{ratingWords[rating]}</Text>
      </Card>

      <Card>
        <Input
          label="Comments (optional)"
          placeholder="On time, friendly, careful with bins…"
          multiline
          numberOfLines={4}
          className="min-h-24 py-3"
          textAlignVertical="top"
          value={review}
          onChangeText={setReview}
        />
        <Body className="mt-3 text-sm text-stone-500">Ratings are shared with the collector's business to keep service reliable.</Body>
      </Card>
    </Screen>
  );
}
