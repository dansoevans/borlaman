import {
  binSizeDetails,
  binSizes,
  createRequest,
  estimatePickupPrice,
  wasteTypeLabels,
  wasteTypes,
  type BinSize,
  type WasteType
} from "@borlaman/shared";
import { Button, Input } from "@borlaman/ui";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { supabase } from "../../lib/supabase";

const timeSlots = ["8:00 AM", "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM"];

export default function NewRequestScreen() {
  const [step, setStep] = useState(1);
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [pickupLat, setPickupLat] = useState("");
  const [pickupLng, setPickupLng] = useState("");
  const [selectedWaste, setSelectedWaste] = useState<WasteType[]>(["household"]);
  const [binSize, setBinSize] = useState<BinSize>("medium");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState("10:00 AM");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  const estimatedPrice = useMemo(() => estimatePickupPrice(binSize), [binSize]);

  function toggleWaste(type: WasteType) {
    setSelectedWaste((current) =>
      current.includes(type) ? current.filter((item) => item !== type) : [...current, type]
    );
  }

  async function submitRequest() {
    setLoading(true);
    const [{ data: userData }, { data: business }] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from("businesses").select("id").eq("slug", "borlaman").single()
    ]);

    if (!userData.user || !business) {
      setLoading(false);
      Alert.alert("Unable to submit", "Sign in and configure the Borlaman business first.");
      return;
    }

    const { data, error } = await createRequest(supabase, {
      business_id: business.id,
      client_id: userData.user.id,
      waste_types: selectedWaste,
      bin_size: binSize,
      pickup_address: address,
      pickup_lat: pickupLat ? Number(pickupLat) : undefined,
      pickup_lng: pickupLng ? Number(pickupLng) : undefined,
      scheduled_date: date,
      scheduled_time: time,
      client_notes: notes
    });
    setLoading(false);

    if (error) {
      Alert.alert("Request failed", error.message);
      return;
    }

    router.replace(`/(tabs)/requests/${data.id}`);
  }

  return (
    <ScrollView className="flex-1 bg-stone-50 px-5 pt-14 dark:bg-slate-950" contentContainerClassName="pb-10">
      <Text className="text-2xl font-bold text-stone-950 dark:text-slate-50">Schedule pickup</Text>
      <Text className="mt-2 text-sm text-stone-600 dark:text-slate-400">Step {step} of 4</Text>
      <View className="my-5 h-2 rounded-full bg-stone-200">
        <View className="h-2 rounded-full bg-emerald-600" style={{ width: `${step * 25}%` }} />
      </View>

      {step === 1 ? (
        <View className="gap-4">
          <Input label="Pickup address" value={address} onChangeText={setAddress} />
          <Input label="Contact phone" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
          <View className="flex-row gap-3">
            <Input className="flex-1" label="Latitude" keyboardType="decimal-pad" value={pickupLat} onChangeText={setPickupLat} />
            <Input className="flex-1" label="Longitude" keyboardType="decimal-pad" value={pickupLng} onChangeText={setPickupLng} />
          </View>
          <Text className="font-semibold text-stone-950 dark:text-slate-50">Waste type</Text>
          <View className="flex-row flex-wrap gap-2">
            {wasteTypes.map((type) => (
              <Pressable key={type} onPress={() => toggleWaste(type)} className={`rounded-xl border px-3 py-3 ${selectedWaste.includes(type) ? "border-emerald-600 bg-emerald-50" : "border-stone-200 bg-white"}`}>
                <Text className="font-semibold text-stone-900">{wasteTypeLabels[type]}</Text>
              </Pressable>
            ))}
          </View>
          <Text className="font-semibold text-stone-950 dark:text-slate-50">Bin size</Text>
          <View className="flex-row gap-2">
            {binSizes.map((size) => (
              <Pressable key={size} onPress={() => setBinSize(size)} className={`flex-1 rounded-xl border p-3 ${binSize === size ? "border-emerald-600 bg-emerald-50" : "border-stone-200 bg-white"}`}>
                <Text className="font-bold text-stone-950">{binSizeDetails[size].label}</Text>
                <Text className="text-sm text-stone-600">{binSizeDetails[size].litres}L</Text>
                <Text className="mt-1 font-semibold text-emerald-700">GHS {binSizeDetails[size].basePrice}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {step === 2 ? (
        <View className="gap-4">
          <Input label="Pickup date" value={date} onChangeText={setDate} />
          <Text className="font-semibold text-stone-950 dark:text-slate-50">Time slot</Text>
          <View className="flex-row flex-wrap gap-2">
            {timeSlots.map((slot) => (
              <Pressable key={slot} onPress={() => setTime(slot)} className={`rounded-xl border px-4 py-3 ${time === slot ? "border-emerald-600 bg-emerald-50" : "border-stone-200 bg-white"}`}>
                <Text className="font-semibold text-stone-900">{slot}</Text>
              </Pressable>
            ))}
          </View>
          <Text className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">Only times at least 2 hours from now should be booked for same-day pickup.</Text>
        </View>
      ) : null}

      {step === 3 ? (
        <View className="gap-4">
          <Input label="Notes for collector" multiline numberOfLines={5} value={notes} onChangeText={setNotes} />
          <View className="rounded-xl border border-dashed border-stone-300 bg-white p-5">
            <Text className="font-semibold text-stone-950">Photos</Text>
            <Text className="mt-1 text-sm text-stone-600">Photo upload is reserved for the storage integration pass.</Text>
          </View>
        </View>
      ) : null}

      {step === 4 ? (
        <View className="gap-4 rounded-xl bg-white p-4 dark:bg-slate-900">
          <Text className="text-lg font-bold text-stone-950 dark:text-slate-50">Review</Text>
          <Text className="text-stone-700 dark:text-slate-300">{address}</Text>
          {pickupLat && pickupLng ? <Text className="text-stone-700 dark:text-slate-300">{pickupLat}, {pickupLng}</Text> : null}
          <Text className="text-stone-700 dark:text-slate-300">{date} at {time}</Text>
          <Text className="text-stone-700 dark:text-slate-300">{selectedWaste.map((type) => wasteTypeLabels[type]).join(", ")}</Text>
          <Text className="text-xl font-bold text-emerald-700">Estimated: GHS {estimatedPrice.toFixed(2)}</Text>
        </View>
      ) : null}

      <View className="mt-8 flex-row gap-3">
        {step > 1 ? <Button className="flex-1" variant="secondary" onPress={() => setStep((value) => value - 1)}>Back</Button> : null}
        {step < 4 ? (
          <Button className="flex-1" onPress={() => setStep((value) => value + 1)}>Next</Button>
        ) : (
          <Button className="flex-1" loading={loading} onPress={submitRequest}>Submit request</Button>
        )}
      </View>
    </ScrollView>
  );
}
