import { getProfile, updateProfile, type Profile } from "@borlaman/shared";
import { Appear, Banner, Button, Card, Input, Screen, ScreenHeader, colors, haptic, showToast } from "@borlaman/ui";
import * as Location from "expo-location";
import { router } from "expo-router";
import { Home, LocateFixed, UserRound } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import MapView, { Marker } from "react-native-maps";
import { PLACEHOLDER_NAME } from "../lib/profile";
import { supabase } from "../lib/supabase";
import { notifyProfileUpdated } from "../lib/useAuthGate";

interface Coords {
  lat: number;
  lng: number;
}

export default function EditProfileScreen() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState("");
  const [street, setStreet] = useState("");
  const [coords, setCoords] = useState<Coords | null>(null);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: existing } = await getProfile(supabase, data.user.id);
      if (!existing) return;
      const next = existing as Profile;
      setProfile(next);
      setFullName(next.full_name === PLACEHOLDER_NAME ? "" : next.full_name);
      setStreet(next.address?.street ?? "");
      if (typeof next.address?.lat === "number" && typeof next.address?.lng === "number") {
        setCoords({ lat: next.address.lat, lng: next.address.lng });
      }
    });
  }, []);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/profile");
  }

  async function locate() {
    setLocating(true);
    setError(undefined);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== Location.PermissionStatus.GRANTED) {
        setError("Allow location access, or type your address.");
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const next = { lat: position.coords.latitude, lng: position.coords.longitude };
      setCoords(next);
      haptic("success");
      const [place] = await Location.reverseGeocodeAsync({ latitude: next.lat, longitude: next.lng });
      const line = [place?.name, place?.street, place?.district ?? place?.subregion, place?.city]
        .filter((part, index, all) => part && all.indexOf(part) === index)
        .join(", ");
      if (line && !street.trim()) setStreet(line);
    } catch {
      setError("Couldn't find you. Type your address instead.");
    } finally {
      setLocating(false);
    }
  }

  const savedName = profile?.full_name === PLACEHOLDER_NAME ? "" : (profile?.full_name ?? "");
  const savedCoords = profile?.address?.lat === coords?.lat && profile?.address?.lng === coords?.lng;
  const dirty =
    profile !== null && (fullName.trim() !== savedName || street.trim() !== (profile.address?.street ?? "") || !savedCoords);

  async function save() {
    if (!profile) return;
    if (fullName.trim().length < 2) return setError("Enter your full name.");
    if (!street.trim()) return setError("Enter your pickup address.");
    setError(undefined);
    setSaving(true);
    const { error: saveError } = await updateProfile(supabase, profile.id, {
      full_name: fullName.trim(),
      address: { ...(profile.address ?? {}), street: street.trim(), ...(coords ? { lat: coords.lat, lng: coords.lng } : {}) }
    });
    setSaving(false);
    if (saveError) return setError(saveError.message);
    notifyProfileUpdated();
    showToast("Profile saved");
    goBack();
  }

  return (
    <Screen
      keyboard
      footer={
        <Button size="lg" loading={saving} disabled={!dirty} onPress={save}>
          Save
        </Button>
      }
    >
      <ScreenHeader title="Edit profile" onBack={goBack} />

      <Appear>
        <Card className="gap-4">
          <Input label="Full name" autoComplete="name" icon={UserRound} value={fullName} onChangeText={setFullName} />
          <Input
            label="Pickup address"
            placeholder="House number, street, area"
            autoComplete="street-address"
            icon={Home}
            value={street}
            onChangeText={setStreet}
            multiline
          />
          <Button variant="secondary" icon={LocateFixed} loading={locating} onPress={locate}>
            {coords ? "Update map pin" : "Use my location"}
          </Button>
        </Card>
      </Appear>

      {coords ? (
        <Appear index={1}>
          <Card padded={false} className="mt-4 overflow-hidden">
            <MapView
              style={{ height: 180 }}
              region={{ latitude: coords.lat, longitude: coords.lng, latitudeDelta: 0.006, longitudeDelta: 0.006 }}
              scrollEnabled={false}
              zoomEnabled={false}
              rotateEnabled={false}
              pitchEnabled={false}
            >
              <Marker coordinate={{ latitude: coords.lat, longitude: coords.lng }} pinColor={colors.brand} />
            </MapView>
            <View className="px-4 py-3">
              <Text className="text-[13px] text-stone-500 dark:text-stone-400">Collectors navigate to this pin.</Text>
            </View>
          </Card>
        </Appear>
      ) : null}

      {error ? <Banner tone="danger" body={error} className="mt-4" /> : null}
    </Screen>
  );
}
