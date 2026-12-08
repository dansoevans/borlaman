import {
  binSizeDetails,
  binSizes,
  createRequest,
  createRequestSchema,
  estimatePickupPrice,
  formatGhs,
  formatPickupDate,
  getFullSlots,
  getProfile,
  isSlotBookable,
  localDateString,
  normalizePhone,
  pickupTimeSlots,
  upcomingPickupDates,
  wasteTypeLabels,
  wasteTypes,
  type BinSize,
  type CreateRequestInput,
  type WasteType,
} from "@borlaman/shared";
import {
  Banner,
  Body,
  Button,
  Caption,
  Card,
  Chip,
  Divider,
  Input,
  ListRow,
  MotionView,
  Screen,
  ScreenHeader,
  SectionHeader,
  StepProgress,
  colors,
  haptic,
  showToast,
} from "@borlaman/ui";
import * as Location from "expo-location";
import { router } from "expo-router";
import {
  CalendarDays,
  Hash,
  Home,
  LocateFixed,
  MapPin,
  Phone,
  Recycle,
  Repeat,
  CalendarCheck,
} from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { FadeInLeft, FadeInRight } from "react-native-reanimated";
import { Alert, ScrollView, Text, View } from "react-native";
import { supabase } from "../../lib/supabase";

interface Account {
  userId: string;
  businessId: string;
}

type Repeat = "once" | "weekly";

const steps = ["Where", "What", "When", "Review"] as const;
const WEEKLY_COUNT = 4;

/** The same weekday `weeks` weeks after a YYYY-MM-DD date. */
function addWeeks(date: string, weeks: number) {
  const [year, month, day] = date.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  return localDateString(new Date(year, month - 1, day + weeks * 7));
}

export default function NewRequestScreen() {
  const dates = useMemo(() => upcomingPickupDates(7), []);
  const [step, setStep] = useState(0);
  const [account, setAccount] = useState<Account | null>(null);
  const [accountError, setAccountError] = useState<string>();
  const [address, setAddress] = useState("");
  const [digitalAddress, setDigitalAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [locating, setLocating] = useState(false);
  const [selectedWaste, setSelectedWaste] = useState<WasteType[]>([
    "household",
  ]);
  const [binSize, setBinSize] = useState<BinSize>("medium");
  const [date, setDate] = useState(
    () =>
      dates.find((day) =>
        pickupTimeSlots.some((slot) => isSlotBookable(day, slot)),
      ) ?? dates[1]!,
  );
  const [time, setTime] = useState<string | null>(null);
  const [fullSlots, setFullSlots] = useState<string[]>([]);
  const [repeat, setRepeat] = useState<Repeat>("once");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  const estimatedPrice = useMemo(() => estimatePickupPrice(binSize), [binSize]);

  // Pre-fill from the profile and book under the user's own business.
  useEffect(() => {
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: profile } = await getProfile(supabase, data.user.id);
      if (!profile?.business_id) {
        setAccountError(
          "Your account isn't linked to a waste business yet, so pickups can't be booked.",
        );
        return;
      }
      setAccount({ userId: data.user.id, businessId: profile.business_id });
      if (profile.phone) setPhone((current) => current || profile.phone);
      if (profile.address?.street)
        setAddress((current) => current || profile.address.street);
      if (profile.address?.lat && profile.address?.lng) {
        setCoords(
          (current) =>
            current ?? { lat: profile.address.lat, lng: profile.address.lng },
        );
      }
    });
  }, []);

  // Grey out slots that have reached the business's capacity.
  useEffect(() => {
    if (!account) return;
    let cancelled = false;
    void getFullSlots(supabase, account.businessId, date).then(({ data }) => {
      if (!cancelled) setFullSlots(data);
    });
    return () => {
      cancelled = true;
    };
  }, [account, date, step]);

  // Drop a chosen time that's no longer available on the chosen date.
  useEffect(() => {
    if (time && (fullSlots.includes(time) || !isSlotBookable(date, time)))
      setTime(null);
  }, [date, fullSlots, time]);

  function toggleWaste(type: WasteType) {
    setSelectedWaste((current) =>
      current.includes(type)
        ? current.filter((item) => item !== type)
        : [...current, type],
    );
  }

  async function useCurrentLocation() {
    setLocating(true);
    setError(undefined);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== Location.PermissionStatus.GRANTED) {
        setError("Allow location access, or type your address instead.");
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const next = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      };
      setCoords(next);

      if (!address.trim()) {
        const [place] = await Location.reverseGeocodeAsync({
          latitude: next.lat,
          longitude: next.lng,
        });
        const line = [
          place?.name,
          place?.street,
          place?.district ?? place?.subregion,
          place?.city,
        ]
          .filter((part, index, all) => part && all.indexOf(part) === index)
          .join(", ");
        if (line) setAddress(line);
      }
    } catch {
      setError("Couldn't get your location. Type your address instead.");
    } finally {
      setLocating(false);
    }
  }

  const digitalAddressValid =
    !digitalAddress.trim() ||
    createRequestSchema.shape.digital_address.safeParse(digitalAddress).success;

  /** Checks the current step; returns an error message or undefined. */
  function validateStep(index: number) {
    if (index === 0) {
      if (address.trim().length < 5) return "Enter the pickup address.";
      if (!normalizePhone(phone))
        return "Enter a phone number the collector can call.";
      if (!digitalAddressValid)
        return "Use the GhanaPostGPS format, e.g. GA-183-8164, or leave it empty.";
    }
    if (index === 1 && selectedWaste.length === 0)
      return "Choose at least one waste type.";
    if (index === 2 && !time) return "Choose a time slot.";
    return undefined;
  }

  // Steps slide in from the side you're moving towards.
  const direction = useRef<1 | -1>(1);

  function next() {
    const problem = validateStep(step);
    setError(problem);
    if (problem) haptic("warning");
    else {
      direction.current = 1;
      setStep((value) => value + 1);
    }
  }

  function back() {
    setError(undefined);
    direction.current = -1;
    if (step > 0) setStep(step - 1);
    else if (router.canGoBack()) router.back();
    else router.replace("/(tabs)");
  }

  const bookingDates =
    repeat === "weekly"
      ? Array.from({ length: WEEKLY_COUNT }, (_, week) => addWeeks(date, week))
      : [date];

  async function submitRequest() {
    if (!account) {
      setError(
        accountError ?? "Your account is still loading. Try again in a moment.",
      );
      return;
    }

    for (const index of [0, 1, 2]) {
      const problem = validateStep(index);
      if (problem) {
        setError(problem);
        setStep(index);
        return;
      }
    }

    const parsed = createRequestSchema.safeParse({
      business_id: account.businessId,
      client_id: account.userId,
      waste_types: selectedWaste,
      bin_size: binSize,
      pickup_address: address.trim(),
      contact_phone: normalizePhone(phone),
      ...(coords ? { pickup_lat: coords.lat, pickup_lng: coords.lng } : {}),
      ...(digitalAddress.trim()
        ? { digital_address: digitalAddress.trim() }
        : {}),
      scheduled_date: date,
      scheduled_time: time,
      ...(notes.trim() ? { client_notes: notes.trim() } : {}),
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Some details are missing.");
      return;
    }

    setError(undefined);
    setLoading(true);

    const created: string[] = [];
    const failed: string[] = [];
    let firstError: string | null = null;
    for (const day of bookingDates) {
      const input: CreateRequestInput = { ...parsed.data, scheduled_date: day };
      const { data, error: createError } = await createRequest(supabase, input);
      if (createError || !data) {
        failed.push(day);
        firstError ??= createError?.message ?? "Couldn't book this pickup.";
      } else {
        created.push(data.id as string);
      }
    }
    setLoading(false);

    if (created.length === 0) {
      if (firstError && /fully booked/i.test(firstError)) {
        setFullSlots((current) => [...current, parsed.data.scheduled_time]);
        setStep(2);
      }
      setError(firstError ?? "Couldn't book this pickup.");
      return;
    }

    const firstId = created[0]!;
    haptic("success");
    showToast(
      created.length > 1 ? `${created.length} pickups booked` : "Pickup booked",
    );
    // Start fresh next time, so going back never shows the booked form again.
    setStep(0);
    setTime(null);
    setRepeat("once");
    setNotes("");
    setError(undefined);
    if (failed.length > 0) {
      Alert.alert(
        `${created.length} of ${bookingDates.length} pickups booked`,
        `These dates couldn't be booked (the slot may be full): ${failed.map((day) => formatPickupDate(day)).join(", ")}. You can book them separately.`,
        [
          {
            text: "OK",
            onPress: () => router.replace(`/(tabs)/requests/${firstId}`),
          },
        ],
      );
      return;
    }
    router.replace(`/(tabs)/requests/${firstId}`);
  }

  const footer =
    step < steps.length - 1 ? (
      <Button size="lg" onPress={next}>
        Continue
      </Button>
    ) : (
      <Button
        size="lg"
        loading={loading}
        disabled={!account}
        onPress={submitRequest}
      >
        {repeat === "weekly" ? `Book ${WEEKLY_COUNT} pickups` : "Book pickup"}
      </Button>
    );

  return (
    <Screen keyboard footer={footer}>
      <ScreenHeader
        title="Book a pickup"
        subtitle={steps[step]}
        onBack={back}
      />
      <View className="mb-6">
        <StepProgress step={step + 1} total={steps.length} />
      </View>

      {accountError ? (
        <Banner tone="danger" className="mb-4" body={accountError} />
      ) : null}

      <MotionView
        key={step}
        entering={(direction.current === 1 ? FadeInRight : FadeInLeft).duration(
          260,
        )}
      >
        {step === 0 ? (
          <Card className="gap-4">
            <Input
              label="Pickup address"
              placeholder="House number, street, area"
              icon={Home}
              value={address}
              onChangeText={setAddress}
            />
            <Button
              variant="secondary"
              icon={LocateFixed}
              loading={locating}
              onPress={useCurrentLocation}
            >
              {coords ? "Location pinned · update" : "Use my current location"}
            </Button>
            {coords ? (
              <View className="-mt-1 flex-row items-center gap-1.5">
                <MapPin size={14} color={colors.brand} />
                <Caption>Pinned on the collector's map.</Caption>
              </View>
            ) : null}
            <Input
              label="GhanaPostGPS address (optional)"
              placeholder="GA-183-8164"
              autoCapitalize="characters"
              autoCorrect={false}
              icon={Hash}
              hint="Helps collectors find you."
              value={digitalAddress}
              onChangeText={setDigitalAddress}
              error={
                digitalAddressValid ? undefined : "Use the format GA-183-8164."
              }
            />
            <Input
              label="Contact phone"
              keyboardType="phone-pad"
              placeholder="024 123 4567"
              icon={Phone}
              value={phone}
              onChangeText={setPhone}
            />
          </Card>
        ) : null}

        {step === 1 ? (
          <View className="gap-6">
            <View>
              <SectionHeader title="Waste type" />
              <View className="flex-row flex-wrap gap-2">
                {wasteTypes.map((type) => (
                  <Chip
                    key={type}
                    label={wasteTypeLabels[type]}
                    selected={selectedWaste.includes(type)}
                    onPress={() => toggleWaste(type)}
                  />
                ))}
              </View>
            </View>
            <View>
              <SectionHeader title="Bin size" />
              <View className="flex-row gap-2">
                {binSizes.map((size) => (
                  <Chip
                    key={size}
                    className="flex-1"
                    label={binSizeDetails[size].label}
                    sublabel={`${binSizeDetails[size].litres}L · ${formatGhs(binSizeDetails[size].basePrice)}`}
                    selected={binSize === size}
                    onPress={() => setBinSize(size)}
                  />
                ))}
              </View>
            </View>
          </View>
        ) : null}

        {step === 2 ? (
          <View className="gap-6">
            <View>
              <SectionHeader title="Day" />
              <ScrollView
                horizontal
                className="-mx-5"
                contentContainerClassName="gap-2 px-5"
                showsHorizontalScrollIndicator={false}
              >
                {dates.map((day) => {
                  const open = pickupTimeSlots.some((slot) =>
                    isSlotBookable(day, slot),
                  );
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
                  const full = fullSlots.includes(slot);
                  const tooSoon = !isSlotBookable(date, slot);
                  return (
                    <Chip
                      key={slot}
                      label={slot}
                      {...(full ? { sublabel: "Full" } : {})}
                      selected={time === slot}
                      disabled={full || tooSoon}
                      onPress={() => setTime(slot)}
                    />
                  );
                })}
              </View>
            </View>
            <Banner
              tone="info"
              body="Same-day pickups need at least 2 hours' notice."
            />
          </View>
        ) : null}

        {step === 3 ? (
          <View className="gap-5">
            <Card padded={false}>
              <ListRow
                className="px-5"
                icon={MapPin}
                title={address}
                subtitle={
                  digitalAddress.trim()
                    ? digitalAddress.trim().toUpperCase()
                    : null
                }
              />
              <Divider />
              <ListRow
                className="px-5"
                icon={CalendarDays}
                title={`${formatPickupDate(date)} at ${time ?? "—"}`}
              />
              <Divider />
              <ListRow
                className="px-5"
                icon={Recycle}
                title={selectedWaste
                  .map((type) => wasteTypeLabels[type])
                  .join(", ")}
                subtitle={`${binSizeDetails[binSize].label} bin`}
              />
              <Divider />
              <ListRow
                className="px-5"
                icon={Phone}
                title={normalizePhone(phone) ?? phone}
                subtitle="Contact phone"
              />
            </Card>

            <View>
              <SectionHeader title="How often" />
              <View className="flex-row gap-2">
                <Chip
                  className="flex-1"
                  label="Once"
                  sublabel="single pickup"
                  icon={CalendarCheck}
                  selected={repeat === "once"}
                  onPress={() => setRepeat("once")}
                />
                <Chip
                  className="flex-1"
                  label="Weekly"
                  sublabel="for 4 weeks"
                  icon={Repeat}
                  selected={repeat === "weekly"}
                  onPress={() => setRepeat("weekly")}
                />
              </View>
              {repeat === "weekly" ? (
                <Caption className="mt-2">
                  {bookingDates.map((day) => formatPickupDate(day)).join(" · ")}{" "}
                  at {time}
                </Caption>
              ) : null}
            </View>

            <Card tone="tint">
              <Caption>
                Estimated price{repeat === "weekly" ? " per pickup" : ""}
              </Caption>
              <Text className="mt-1 text-3xl font-bold text-emerald-800 dark:text-emerald-200">
                {formatGhs(estimatedPrice)}
              </Text>
              <Body className="mt-1 text-sm text-stone-600">
                Final price is set by weight.
              </Body>
            </Card>

            <Input
              label="Notes for the collector (optional)"
              placeholder="Gate code, where the bins are…"
              multiline
              numberOfLines={4}
              className="min-h-24 py-3"
              textAlignVertical="top"
              value={notes}
              onChangeText={setNotes}
            />
          </View>
        ) : null}
      </MotionView>

      {error ? <Banner tone="danger" className="mt-4" body={error} /> : null}
    </Screen>
  );
}
