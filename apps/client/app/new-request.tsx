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
  getRequestById,
  isSlotBookable,
  localDateString,
  pickupTimeSlots,
  upcomingPickupDates,
  wasteTypeLabels,
  wasteTypes,
  type BinSize,
  type CreateRequestInput,
  type PickupRequest,
  type WasteType,
} from "@borlaman/shared";
import {
  Banner,
  Button,
  Card,
  Divider,
  Input,
  MotionView,
  PressableScale,
  Screen,
  ScreenHeader,
  SegmentedControl,
  StepProgress,
  colors,
  haptic,
  showToast,
} from "@borlaman/ui";
import * as Location from "expo-location";
import { router, useLocalSearchParams } from "expo-router";
import {
  Biohazard,
  Check,
  Cpu,
  CupSoda,
  Hash,
  Home,
  Leaf,
  LocateFixed,
  MapPinned,
  Newspaper,
  Trash2,
  type LucideIcon,
} from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { FadeIn, FadeInLeft, FadeInRight } from "react-native-reanimated";
import { ActivityIndicator, Alert, ScrollView, Text, View } from "react-native";
import { PhoneField } from "../components/PhoneField";
import { PinPicker } from "../components/PinPicker";
import { DEFAULT_COUNTRY_ISO, countryByIso } from "../lib/countries";
import { checkPhone, formatPhone, splitPhone } from "../lib/phone";
import { supabase } from "../lib/supabase";

interface Account {
  userId: string;
  businessId: string;
}

type Repeat = "once" | "weekly";

const steps = [
  { title: "Where should we collect?", hint: "Your address and a number the collector can call." },
  { title: "What are we collecting?", hint: "Choose the waste types and how much there is." },
  { title: "When suits you?", hint: "Pick a day and a time for the pickup." },
  { title: "Review and book", hint: "Check the details before you confirm." },
] as const;
const WEEKLY_COUNT = 4;

const wasteIcons: Record<WasteType, LucideIcon> = {
  household: Trash2,
  plastic: CupSoda,
  organic: Leaf,
  paper: Newspaper,
  electronic: Cpu,
  hazardous: Biohazard,
};

function parseDate(date: string) {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  return new Date(year, month - 1, day);
}

/** The same weekday `weeks` weeks after a YYYY-MM-DD date. */
function addWeeks(date: string, weeks: number) {
  const start = parseDate(date);
  return localDateString(
    new Date(start.getFullYear(), start.getMonth(), start.getDate() + weeks * 7),
  );
}

export default function NewRequestScreen() {
  const { again } = useLocalSearchParams<{ again?: string }>();
  const dates = useMemo(() => upcomingPickupDates(7), []);
  const [step, setStep] = useState(0);
  const [account, setAccount] = useState<Account | null>(null);
  const [accountError, setAccountError] = useState<string>();

  const [address, setAddress] = useState("");
  const [digitalAddress, setDigitalAddress] = useState("");
  const [country, setCountry] = useState(() => countryByIso(DEFAULT_COUNTRY_ISO));
  const [phone, setPhone] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [picking, setPicking] = useState(false);
  const [selectedWaste, setSelectedWaste] = useState<WasteType[]>(["household"]);
  const [binSize, setBinSize] = useState<BinSize>("medium");
  const [date, setDate] = useState(
    () =>
      dates.find((day) => pickupTimeSlots.some((slot) => isSlotBookable(day, slot))) ??
      dates[1]!,
  );
  const [time, setTime] = useState<string | null>(null);
  const [fullSlots, setFullSlots] = useState<string[]>([]);
  const [repeat, setRepeat] = useState<Repeat>("once");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<"address" | "phone" | "digital", string | undefined>>
  >({});
  const [loading, setLoading] = useState(false);

  const estimatedPrice = useMemo(() => estimatePickupPrice(binSize), [binSize]);

  // Pre-fill from the profile and book under the resident's own business.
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
      if (profile.phone) {
        const split = splitPhone(profile.phone, DEFAULT_COUNTRY_ISO);
        setCountry((current) => (phoneRef.current ? current : split.country));
        setPhone((current) => current || split.national);
      }
      if (profile.address?.street) setAddress((current) => current || profile.address.street);
      if (profile.address?.lat && profile.address?.lng) {
        setCoords((current) => current ?? { lat: profile.address.lat, lng: profile.address.lng });
      }
    });
  }, []);
  const phoneRef = useRef(phone);
  phoneRef.current = phone;

  // "Book again" on a past pickup opens this screen with its details.
  useEffect(() => {
    if (!again) return;
    void getRequestById(supabase, again).then(({ data }) => {
      const past = data as PickupRequest | null;
      if (!past) return;
      setAddress(past.pickup_address);
      setDigitalAddress(past.digital_address ?? "");
      if (past.pickup_lat && past.pickup_lng)
        setCoords({ lat: Number(past.pickup_lat), lng: Number(past.pickup_lng) });
      if (past.contact_phone) {
        const split = splitPhone(past.contact_phone, DEFAULT_COUNTRY_ISO);
        setCountry(split.country);
        setPhone(split.national);
      }
      if (past.waste_types.length) setSelectedWaste(past.waste_types);
      if (past.bin_size) setBinSize(past.bin_size);
      if (past.client_notes) setNotes(past.client_notes);
    });
  }, [again]);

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
    if (time && (fullSlots.includes(time) || !isSlotBookable(date, time))) setTime(null);
  }, [date, fullSlots, time]);

  function toggleWaste(type: WasteType) {
    setSelectedWaste((current) =>
      current.includes(type) ? current.filter((item) => item !== type) : [...current, type],
    );
  }

  async function useCurrentLocation() {
    setLocating(true);
    setError(undefined);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== Location.PermissionStatus.GRANTED) {
        setError("Location access is off. Allow it in Settings, or type your address instead.");
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const next = { lat: position.coords.latitude, lng: position.coords.longitude };
      setCoords(next);
      haptic("success");

      if (!address.trim()) {
        const [place] = await Location.reverseGeocodeAsync({
          latitude: next.lat,
          longitude: next.lng,
        });
        const line = [place?.name, place?.street, place?.district ?? place?.subregion, place?.city]
          .filter((part, index, all) => part && all.indexOf(part) === index)
          .join(", ");
        if (line) setAddress(line);
      }
    } catch {
      setError("We couldn't find your location. Type your address instead.");
    } finally {
      setLocating(false);
    }
  }

  const digitalAddressValid =
    !digitalAddress.trim() ||
    createRequestSchema.shape.digital_address.safeParse(digitalAddress).success;
  const phoneCheck = checkPhone(phone, country);

  /** Checks a step; returns a message for the banner, or undefined. */
  function validateStep(index: number) {
    if (index === 0) {
      const problems = {
        address:
          address.trim().length < 5 ? "Enter the house number, street and area." : undefined,
        phone: phoneCheck.ok ? undefined : phoneCheck.message,
        digital: digitalAddressValid ? undefined : "Use the format GA-183-8164, or leave it empty.",
      };
      setFieldErrors(problems);
      if (problems.address || problems.phone || problems.digital) return "skip-banner";
    }
    if (index === 1 && selectedWaste.length === 0) return "Choose at least one type of waste.";
    if (index === 2 && !time) return "Choose a time for the pickup.";
    return undefined;
  }

  // Steps slide in from the side you're moving towards.
  const direction = useRef<1 | -1>(1);

  function goTo(index: number) {
    setError(undefined);
    direction.current = index > step ? 1 : -1;
    setStep(index);
  }

  function next() {
    const problem = validateStep(step);
    setError(problem === "skip-banner" ? undefined : problem);
    if (problem) haptic("warning");
    else goTo(step + 1);
  }

  function back() {
    setError(undefined);
    if (step > 0) goTo(step - 1);
    else if (router.canGoBack()) router.back();
    else router.replace("/(tabs)");
  }

  const bookingDates =
    repeat === "weekly"
      ? Array.from({ length: WEEKLY_COUNT }, (_, week) => addWeeks(date, week))
      : [date];

  async function submitRequest() {
    if (!account) {
      setError(accountError ?? "Your account is still loading. Try again in a moment.");
      return;
    }

    for (const index of [0, 1, 2]) {
      const problem = validateStep(index);
      if (problem) {
        goTo(index);
        setError(problem === "skip-banner" ? undefined : problem);
        return;
      }
    }

    const parsed = createRequestSchema.safeParse({
      business_id: account.businessId,
      client_id: account.userId,
      waste_types: selectedWaste,
      bin_size: binSize,
      pickup_address: address.trim(),
      contact_phone: phoneCheck.ok ? phoneCheck.e164 : phone,
      ...(coords ? { pickup_lat: coords.lat, pickup_lng: coords.lng } : {}),
      ...(digitalAddress.trim() ? { digital_address: digitalAddress.trim() } : {}),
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
      haptic("warning");
      if (firstError && /fully booked/i.test(firstError)) {
        setFullSlots((current) => [...current, parsed.data.scheduled_time]);
        goTo(2);
        setError("That time just filled up. Pick another slot.");
        return;
      }
      setError(
        firstError && /network|fetch/i.test(firstError)
          ? "You're offline. Check your connection and try again."
          : "We couldn't book this pickup. Please try again in a moment.",
      );
      return;
    }

    const firstId = created[0]!;
    haptic("success");
    showToast(created.length > 1 ? `${created.length} pickups booked` : "Pickup booked");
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
        [{ text: "OK", onPress: () => router.replace(`/requests/${firstId}`) }],
      );
      return;
    }
    router.replace(`/requests/${firstId}`);
  }

  const footer =
    step < steps.length - 1 ? (
      <Button size="lg" onPress={next}>
        Continue
      </Button>
    ) : (
      <Button size="lg" loading={loading} disabled={!account} onPress={submitRequest}>
        {repeat === "weekly"
          ? `Book ${WEEKLY_COUNT} pickups`
          : `Book pickup · ${formatGhs(estimatedPrice)}`}
      </Button>
    );

  return (
    <Screen keyboard footer={footer}>
      <ScreenHeader title="Book a pickup" subtitle={`Step ${step + 1} of ${steps.length}`} onBack={back} />
      <StepProgress step={step + 1} total={steps.length} />

      {accountError ? <Banner tone="danger" className="mt-5" body={accountError} /> : null}

      <MotionView
        key={step}
        className="mt-7"
        entering={(direction.current === 1 ? FadeInRight : FadeInLeft).duration(240)}
      >
        <Text className="text-[26px] font-bold tracking-tight text-stone-900 dark:text-stone-50">
          {steps[step]!.title}
        </Text>
        <Text className="mb-6 mt-1.5 text-[15px] leading-[21px] text-stone-500 dark:text-stone-400">
          {steps[step]!.hint}
        </Text>

        {step === 0 ? (
          <View className="gap-5">
            <View className="gap-2.5">
              <Input
                label="Pickup address"
                placeholder="House number, street, area"
                icon={Home}
                value={address}
                onChangeText={(text) => {
                  setAddress(text);
                  if (fieldErrors.address) setFieldErrors((c) => ({ ...c, address: undefined }));
                }}
                error={fieldErrors.address}
              />
              {coords ? (
                <View className="flex-row items-center gap-2 py-1">
                  <Check size={16} color={colors.brand} />
                  <Text className="flex-1 text-[14px] text-stone-600 dark:text-stone-300">
                    Pinned on the map for the collector
                  </Text>
                  <PressableScale
                    accessibilityRole="button"
                    haptics="selection"
                    hitSlop={8}
                    onPress={() => setPicking(true)}
                  >
                    <Text className="text-[14px] font-semibold text-emerald-700 dark:text-emerald-300">
                      Adjust pin
                    </Text>
                  </PressableScale>
                </View>
              ) : (
                <View className="flex-row items-center gap-5 py-1">
                  <PressableScale
                    accessibilityRole="button"
                    haptics="selection"
                    disabled={locating}
                    onPress={useCurrentLocation}
                    className="flex-row items-center gap-2"
                  >
                    {locating ? (
                      <ActivityIndicator size="small" color={colors.brand} />
                    ) : (
                      <LocateFixed size={16} color={colors.brand} />
                    )}
                    <Text className="text-[14px] font-semibold text-emerald-700 dark:text-emerald-300">
                      {locating ? "Finding you…" : "Use my location"}
                    </Text>
                  </PressableScale>
                  <PressableScale
                    accessibilityRole="button"
                    haptics="selection"
                    onPress={() => setPicking(true)}
                    className="flex-row items-center gap-2"
                  >
                    <MapPinned size={16} color={colors.brand} />
                    <Text className="text-[14px] font-semibold text-emerald-700 dark:text-emerald-300">
                      Choose on map
                    </Text>
                  </PressableScale>
                </View>
              )}
            </View>
            <PinPicker
              visible={picking}
              initial={coords}
              onClose={() => setPicking(false)}
              onConfirm={(pin) => {
                setCoords({ lat: pin.lat, lng: pin.lng });
                if (!address.trim() && pin.address) setAddress(pin.address);
                setPicking(false);
              }}
            />

            <PhoneField
              label="Contact phone"
              country={country}
              onCountryChange={setCountry}
              placeholder={country.iso === "GH" ? "24 123 4567" : "Phone number"}
              value={phone}
              onChangeText={(text) => {
                setPhone(text);
                if (fieldErrors.phone) setFieldErrors((c) => ({ ...c, phone: undefined }));
              }}
              error={fieldErrors.phone}
            />

            <Input
              label="GhanaPostGPS address (optional)"
              placeholder="GA-183-8164"
              autoCapitalize="characters"
              autoCorrect={false}
              icon={Hash}
              value={digitalAddress}
              onChangeText={(text) => {
                setDigitalAddress(text);
                if (fieldErrors.digital) setFieldErrors((c) => ({ ...c, digital: undefined }));
              }}
              error={fieldErrors.digital}
            />
          </View>
        ) : null}

        {step === 1 ? (
          <View className="gap-7">
            <View>
              <Label>Waste type</Label>
              <View className="flex-row flex-wrap justify-between gap-y-2.5">
                {wasteTypes.map((type) => (
                  <WasteTile
                    key={type}
                    type={type}
                    selected={selectedWaste.includes(type)}
                    onPress={() => toggleWaste(type)}
                  />
                ))}
              </View>
              {selectedWaste.includes("hazardous") ? (
                <Banner
                  tone="warning"
                  className="mt-3"
                  body="Keep hazardous items sealed in their original containers, and say what they are in the notes."
                />
              ) : null}
            </View>

            <View>
              <Label>Bin size</Label>
              <View className="flex-row gap-2.5">
                {binSizes.map((size) => (
                  <BinTile
                    key={size}
                    size={size}
                    selected={binSize === size}
                    onPress={() => setBinSize(size)}
                  />
                ))}
              </View>
            </View>
          </View>
        ) : null}

        {step === 2 ? (
          <View className="gap-7">
            <View>
              <Label>Day</Label>
              <ScrollView
                horizontal
                className="-mx-5"
                contentContainerClassName="gap-2 px-5"
                showsHorizontalScrollIndicator={false}
              >
                {dates.map((day) => (
                  <DayTile
                    key={day}
                    day={day}
                    open={pickupTimeSlots.some((slot) => isSlotBookable(day, slot))}
                    selected={date === day}
                    onPress={() => setDate(day)}
                  />
                ))}
              </ScrollView>
            </View>

            <View>
              <Label>Time</Label>
              <View className="flex-row flex-wrap justify-between gap-y-2.5">
                {pickupTimeSlots.map((slot) => {
                  const full = fullSlots.includes(slot);
                  const disabled = full || !isSlotBookable(date, slot);
                  return (
                    <SlotTile
                      key={slot}
                      slot={slot}
                      note={full ? "Full" : disabled ? "Unavailable" : undefined}
                      selected={time === slot}
                      disabled={disabled}
                      onPress={() => setTime(slot)}
                    />
                  );
                })}
              </View>
              <Text className="mt-3 text-[13px] text-stone-500 dark:text-stone-400">
                Same-day pickups need at least 2 hours' notice.
              </Text>
            </View>
          </View>
        ) : null}

        {step === 3 ? (
          <View className="gap-7">
            <Card padded={false}>
              <ReviewRow
                label="Address"
                value={address}
                detail={[
                  digitalAddress.trim().toUpperCase(),
                  phoneCheck.ok ? formatPhone(phoneCheck.e164) : phone,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                onEdit={() => goTo(0)}
              />
              <Divider className="mx-5" />
              <ReviewRow
                label="Waste"
                value={selectedWaste.map((type) => wasteTypeLabels[type]).join(", ")}
                detail={`${binSizeDetails[binSize].label} bin · ${binSizeDetails[binSize].litres}L`}
                onEdit={() => goTo(1)}
              />
              <Divider className="mx-5" />
              <ReviewRow
                label="Date and time"
                value={`${formatPickupDate(date)} at ${time ?? "—"}`}
                onEdit={() => goTo(2)}
              />
            </Card>

            <View>
              <Label>Frequency</Label>
              <SegmentedControl
                options={[
                  { value: "once", label: "One-off" },
                  { value: "weekly", label: `Weekly · ${WEEKLY_COUNT} weeks` },
                ]}
                value={repeat}
                onChange={setRepeat}
              />
              {repeat === "weekly" ? (
                <MotionView entering={FadeIn.duration(200)}>
                  <Text className="mt-2.5 text-[13px] text-stone-500 dark:text-stone-400">
                    {bookingDates.map((day) => formatPickupDate(day)).join(", ")} at {time}
                  </Text>
                </MotionView>
              ) : null}
            </View>

            <Input
              label="Notes for the collector (optional)"
              placeholder="Gate code, where the bins are…"
              multiline
              numberOfLines={4}
              maxLength={500}
              className="min-h-24"
              value={notes}
              onChangeText={setNotes}
            />

            <View className="gap-2.5 rounded-3xl bg-stone-100 p-5 dark:bg-stone-900">
              <PriceLine
                label={`${binSizeDetails[binSize].label} bin pickup`}
                value={formatGhs(estimatedPrice)}
              />
              {repeat === "weekly" ? (
                <PriceLine
                  label={`Total for ${WEEKLY_COUNT} pickups`}
                  value={formatGhs(estimatedPrice * WEEKLY_COUNT)}
                  strong
                />
              ) : null}
              <Text className="text-[13px] leading-[18px] text-stone-500 dark:text-stone-400">
                Estimated. You pay after the pickup, and the final price is set by weight.
              </Text>
            </View>
          </View>
        ) : null}
      </MotionView>

      {error ? (
        <MotionView entering={FadeIn.duration(200)}>
          <Banner tone="danger" className="mt-5" body={error} />
        </MotionView>
      ) : null}
    </Screen>
  );
}

/* ----------------------------- pieces ----------------------------- */

function Label({ children }: { children: string }) {
  return (
    <Text className="mb-3 text-sm font-medium text-stone-700 dark:text-stone-200">
      {children}
    </Text>
  );
}

const tileBase = "rounded-2xl border";
const tileOn = "border-emerald-600 bg-emerald-50 dark:border-emerald-500 dark:bg-emerald-950";
const tileOff = "border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900";
const tileDisabled = "border-stone-100 bg-stone-100 dark:border-stone-900 dark:bg-stone-900";

function WasteTile({
  type,
  selected,
  onPress,
}: {
  type: WasteType;
  selected: boolean;
  onPress: () => void;
}) {
  const Icon = wasteIcons[type];
  return (
    <PressableScale
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={wasteTypeLabels[type]}
      haptics="selection"
      scaleTo={0.97}
      onPress={onPress}
      className={`w-[31.8%] items-center gap-2 py-4 ${tileBase} ${selected ? tileOn : tileOff}`}
    >
      <Icon size={22} color={selected ? colors.brand : colors.textMuted} strokeWidth={1.8} />
      <Text
        className={`text-[13px] font-semibold ${
          selected ? "text-emerald-800 dark:text-emerald-200" : "text-stone-700 dark:text-stone-200"
        }`}
      >
        {wasteTypeLabels[type]}
      </Text>
    </PressableScale>
  );
}

function BinTile({
  size,
  selected,
  onPress,
}: {
  size: BinSize;
  selected: boolean;
  onPress: () => void;
}) {
  const details = binSizeDetails[size];
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${details.label} bin, ${details.litres} litres, ${formatGhs(details.basePrice)}`}
      haptics="selection"
      scaleTo={0.97}
      onPress={onPress}
      className={`flex-1 items-center px-2 py-4 ${tileBase} ${selected ? tileOn : tileOff}`}
    >
      <Text
        className={`text-[15px] font-semibold ${
          selected ? "text-emerald-800 dark:text-emerald-200" : "text-stone-900 dark:text-stone-50"
        }`}
      >
        {details.label}
      </Text>
      <Text className="mt-0.5 text-[13px] text-stone-500 dark:text-stone-400">
        {details.litres} litres
      </Text>
      <Text
        className={`mt-2 text-[15px] font-bold ${
          selected ? "text-emerald-800 dark:text-emerald-200" : "text-stone-900 dark:text-stone-50"
        }`}
      >
        {formatGhs(details.basePrice)}
      </Text>
    </PressableScale>
  );
}

function DayTile({
  day,
  open,
  selected,
  onPress,
}: {
  day: string;
  open: boolean;
  selected: boolean;
  onPress: () => void;
}) {
  const value = parseDate(day);
  const relative = formatPickupDate(day);
  const top =
    relative === "Today"
      ? "Today"
      : value.toLocaleDateString("en-GB", { weekday: "short" });
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: !open }}
      accessibilityLabel={`${relative}${open ? "" : ", unavailable"}`}
      haptics="selection"
      disabled={!open}
      onPress={onPress}
      className={`h-[76px] w-16 items-center justify-center ${tileBase} ${
        selected ? "border-emerald-700 bg-emerald-700" : open ? tileOff : tileDisabled
      }`}
    >
      <Text
        className={`text-xs font-medium ${
          selected ? "text-emerald-100" : open ? "text-stone-500 dark:text-stone-400" : "text-stone-400 dark:text-stone-600"
        }`}
      >
        {top}
      </Text>
      <Text
        className={`mt-0.5 text-[22px] font-bold ${
          selected ? "text-white" : open ? "text-stone-900 dark:text-stone-50" : "text-stone-400 dark:text-stone-600"
        }`}
      >
        {value.getDate()}
      </Text>
    </PressableScale>
  );
}

function SlotTile({
  slot,
  note,
  selected,
  disabled,
  onPress,
}: {
  slot: string;
  note?: string | undefined;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={`${slot}${note ? `, ${note.toLowerCase()}` : ""}`}
      haptics="selection"
      scaleTo={0.96}
      disabled={disabled}
      onPress={onPress}
      className={`h-[52px] w-[31.8%] items-center justify-center ${tileBase} ${
        selected ? "border-emerald-700 bg-emerald-700" : disabled ? tileDisabled : tileOff
      }`}
    >
      <Text
        className={`text-[15px] font-semibold ${
          selected ? "text-white" : disabled ? "text-stone-400 dark:text-stone-600" : "text-stone-800 dark:text-stone-100"
        }`}
      >
        {slot}
      </Text>
      {note && !selected ? (
        <Text className="text-[10px] text-stone-400 dark:text-stone-600">{note}</Text>
      ) : null}
    </PressableScale>
  );
}

function ReviewRow({
  label,
  value,
  detail,
  onEdit,
}: {
  label: string;
  value: string;
  detail?: string;
  onEdit: () => void;
}) {
  return (
    <View className="flex-row items-start gap-3 px-5 py-4">
      <View className="flex-1">
        <Text className="text-[13px] text-stone-500 dark:text-stone-400">{label}</Text>
        <Text className="mt-0.5 text-[15px] font-semibold text-stone-900 dark:text-stone-50">
          {value}
        </Text>
        {detail ? (
          <Text className="mt-0.5 text-[13px] text-stone-500 dark:text-stone-400">{detail}</Text>
        ) : null}
      </View>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`Edit ${label.toLowerCase()}`}
        haptics="selection"
        hitSlop={8}
        onPress={onEdit}
      >
        <Text className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Edit</Text>
      </PressableScale>
    </View>
  );
}

function PriceLine({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className={`text-[15px] ${strong ? "font-semibold text-stone-900 dark:text-stone-50" : "text-stone-700 dark:text-stone-200"}`}>
        {label}
      </Text>
      <Text className="text-[15px] font-semibold text-stone-900 dark:text-stone-50">{value}</Text>
    </View>
  );
}
