import { Button, colors, haptic, shadow } from "@borlaman/ui";
import * as Location from "expo-location";
import { LocateFixed, MapPin, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, Platform, Pressable, Text, View } from "react-native";
import MapView, { PROVIDER_DEFAULT, PROVIDER_GOOGLE, type Region } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export interface PickedPin {
  lat: number;
  lng: number;
  /** A readable line for the spot, when the phone could look one up. */
  address?: string | undefined;
}

// Central Accra, for when there's no pin and no location yet.
const fallbackRegion: Region = { latitude: 5.6037, longitude: -0.187, latitudeDelta: 0.03, longitudeDelta: 0.03 };
const zoomed = { latitudeDelta: 0.004, longitudeDelta: 0.004 };

async function describe(lat: number, lng: number) {
  try {
    const [place] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    const line = [place?.name, place?.street, place?.district ?? place?.subregion, place?.city]
      .filter((part, index, all) => part && all.indexOf(part) === index)
      .join(", ");
    return line || undefined;
  } catch {
    return undefined;
  }
}

/**
 * Full-screen map with a fixed pin in the middle: the resident drags the map
 * until the pin sits on their gate, then confirms.
 */
export function PinPicker({
  visible,
  initial,
  onClose,
  onConfirm
}: {
  visible: boolean;
  initial: { lat: number; lng: number } | null;
  onClose: () => void;
  onConfirm: (pin: PickedPin) => void;
}) {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const [center, setCenter] = useState<{ lat: number; lng: number } | null>(initial);
  const [label, setLabel] = useState<string>();
  const [looking, setLooking] = useState(false);
  const [locating, setLocating] = useState(false);
  const lookup = useRef(0);

  useEffect(() => {
    if (!visible) return;
    setCenter(initial);
    setLabel(undefined);
    if (initial) void updateLabel(initial.lat, initial.lng);
    else void goToMe();
    // Only when the picker opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  async function updateLabel(lat: number, lng: number) {
    const id = ++lookup.current;
    setLooking(true);
    const line = await describe(lat, lng);
    if (id !== lookup.current) return;
    setLabel(line);
    setLooking(false);
  }

  async function goToMe() {
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) return;
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      mapRef.current?.animateToRegion(
        { latitude: position.coords.latitude, longitude: position.coords.longitude, ...zoomed },
        400
      );
    } catch {
      // Stay where the map is; the resident can drag it.
    } finally {
      setLocating(false);
    }
  }

  function handleRegionChange(region: Region) {
    const next = { lat: region.latitude, lng: region.longitude };
    setCenter(next);
    void updateLabel(next.lat, next.lng);
  }

  const start = initial ? { latitude: initial.lat, longitude: initial.lng, ...zoomed } : fallbackRegion;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View className="flex-1 bg-stone-100 dark:bg-stone-950">
        <MapView
          ref={mapRef}
          provider={Platform.OS === "android" ? PROVIDER_GOOGLE : PROVIDER_DEFAULT}
          style={{ flex: 1 }}
          initialRegion={start}
          onRegionChangeComplete={handleRegionChange}
          showsUserLocation
          showsMyLocationButton={false}
          pitchEnabled={false}
          toolbarEnabled={false}
        />

        {/* The pin stays in the middle; its tip marks the spot. */}
        <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
          <View style={{ marginBottom: 40 }} className="items-center">
            <MapPin size={44} color={colors.brandStrong} fill={colors.brand} strokeWidth={1.6} />
          </View>
        </View>

        <View className="absolute left-4 right-4 flex-row items-center justify-between" style={{ top: insets.top + 8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close map"
            onPress={onClose}
            className="h-11 w-11 items-center justify-center rounded-full bg-white active:opacity-80 dark:bg-stone-900"
            style={shadow.card}
          >
            <X size={22} color={colors.text} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go to my location"
            onPress={() => void goToMe()}
            className="h-11 w-11 items-center justify-center rounded-full bg-white active:opacity-80 dark:bg-stone-900"
            style={shadow.card}
          >
            {locating ? <ActivityIndicator color={colors.brand} /> : <LocateFixed size={20} color={colors.brand} />}
          </Pressable>
        </View>

        <View
          className="absolute bottom-0 left-0 right-0 gap-4 rounded-t-3xl bg-white px-5 pt-5 dark:bg-stone-900"
          style={[shadow.raised, { paddingBottom: Math.max(insets.bottom, 16) }]}
        >
          <View>
            <Text className="text-[13px] text-stone-500 dark:text-stone-400">Move the map so the pin is on your gate</Text>
            <Text numberOfLines={2} className="mt-1 text-[17px] font-semibold text-stone-900 dark:text-stone-50">
              {looking && !label ? "Finding the address…" : label ?? "Pinned location"}
            </Text>
          </View>
          <Button
            size="lg"
            disabled={!center}
            onPress={() => {
              if (!center) return;
              haptic("success");
              onConfirm({ ...center, address: label });
            }}
          >
            Confirm location
          </Button>
        </View>
      </View>
    </Modal>
  );
}
