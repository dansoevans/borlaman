import {
  formatPickupDate,
  getFullSlots,
  getRequestById,
  isSlotBookable,
  pickupTimeSlots,
  rescheduleRequest,
  upcomingPickupDates,
  type PickupRequest
} from "@borlaman/shared";
import { Banner, Button, Caption, Card, Chip, Screen, ScreenHeader, SectionHeader, Skeleton, colors } from "@borlaman/ui";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowRight, CalendarDays } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { supabase } from "../../../../../lib/supabase";

const changeable = ["pending", "assigned", "accepted"];

export default function RescheduleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const dates = useMemo(() => upcomingPickupDates(7), []);
  const [request, setRequest] = useState<PickupRequest | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [fullSlots, setFullSlots] = useState<string[]>([]);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    void getRequestById(supabase, id).then(({ data }) => {
      const next = data as PickupRequest | null;
      setRequest(next);
      if (next) {
        const current = dates.includes(next.scheduled_date) ? next.scheduled_date : null;
        setDate(current ?? dates.find((day) => pickupTimeSlots.some((slot) => isSlotBookable(day, slot))) ?? dates[1]!);
      }
    });
  }, [id, dates]);

  useEffect(() => {
    if (!request || !date) return;
    let cancelled = false;
    void getFullSlots(supabase, request.business_id, date).then(({ data }) => {
      if (!cancelled) setFullSlots(data);
    });
    return () => {
      cancelled = true;
    };
  }, [request, date]);

  useEffect(() => {
    if (date && time && (fullSlots.includes(time) || !isSlotBookable(date, time))) setTime(null);
  }, [date, fullSlots, time]);

  function goBack() {
    if (router.canGoBack()) router.back();
    else if (id) router.replace(`/(tabs)/requests/${id}`);
    else router.replace("/(tabs)/history");
  }

  const isCurrentSlot = request !== null && date === request.scheduled_date && time === request.scheduled_time;

  async function handleSave() {
    if (!id || !date || !time) {
      setError("Choose a new day and time.");
      return;
    }
    setError(undefined);
    setSaving(true);
    try {
      const { error: saveError } = await rescheduleRequest(supabase, id, { scheduled_date: date, scheduled_time: time });
      if (saveError) {
        if (/fully booked|full/i.test(saveError.message)) setFullSlots((current) => [...current, time]);
        setError(saveError.message);
        return;
      }
      Alert.alert("Pickup moved", `Your pickup is now ${formatPickupDate(date)} at ${time}.`, [{ text: "OK", onPress: goBack }]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't reschedule. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const locked = request !== null && !changeable.includes(request.status);

  return (
    <Screen
      footer={
        <Button size="lg" loading={saving} disabled={!time || isCurrentSlot || locked} onPress={handleSave}>
          Move pickup
        </Button>
      }
    >
      <ScreenHeader title="Reschedule" subtitle="Pick a new day and time" onBack={goBack} />

      {request ? (
        <Card tone="tint" className="mb-6 flex-row items-center gap-3">
          <CalendarDays size={20} color={colors.brand} />
          <View className="flex-1">
            <Caption>Currently</Caption>
            <Text className="text-[15px] font-semibold text-stone-900 dark:text-stone-50">
              {formatPickupDate(request.scheduled_date)} at {request.scheduled_time}
            </Text>
          </View>
          {date && time && !isCurrentSlot ? (
            <>
              <ArrowRight size={16} color={colors.textMuted} />
              <View className="flex-1">
                <Caption>New</Caption>
                <Text className="text-[15px] font-semibold text-emerald-800 dark:text-emerald-200">
                  {formatPickupDate(date)} at {time}
                </Text>
              </View>
            </>
          ) : null}
        </Card>
      ) : (
        <View className="mb-6">
          <Skeleton height={64} radius={24} />
        </View>
      )}

      {locked ? (
        <Banner tone="warning" body="This pickup is already under way, so it can't be moved. Message your collector instead." />
      ) : (
        <View className="gap-6">
          <View>
            <SectionHeader title="Day" />
            <ScrollView horizontal className="-mx-5" contentContainerClassName="gap-2 px-5" showsHorizontalScrollIndicator={false}>
              {dates.map((day) => {
                const open = pickupTimeSlots.some((slot) => isSlotBookable(day, slot));
                return (
                  <Chip
                    key={day}
                    label={formatPickupDate(day)}
                    {...(!open ? { sublabel: "Closed" } : {})}
                    selected={date === day}
                    disabled={!open}
                    onPress={() => setDate(day)}
                  />
                );
              })}
            </ScrollView>
          </View>
          <View>
            <SectionHeader title="Time" />
            <View className="flex-row flex-wrap gap-2">
              {pickupTimeSlots.map((slot) => {
                const full = date ? fullSlots.includes(slot) : false;
                const tooSoon = !date || !isSlotBookable(date, slot);
                const current = request?.scheduled_date === date && request?.scheduled_time === slot;
                return (
                  <Chip
                    key={slot}
                    label={slot}
                    {...(current ? { sublabel: "Current" } : full ? { sublabel: "Full" } : {})}
                    selected={time === slot}
                    disabled={full || tooSoon}
                    onPress={() => setTime(slot)}
                  />
                );
              })}
            </View>
          </View>
          <Banner tone="info" body="Your collector is told about the change. Pickups need at least 2 hours' notice." />
        </View>
      )}

      {error ? <Banner tone="danger" className="mt-4" body={error} /> : null}
    </Screen>
  );
}
