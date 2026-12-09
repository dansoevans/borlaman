import { uploadAvatar } from "@borlaman/shared";
import * as ImagePicker from "expo-image-picker";
import { Alert } from "react-native";
import { supabase } from "./supabase";

const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

function chooseSource(): Promise<"camera" | "library" | null> {
  return new Promise((resolve) => {
    Alert.alert(
      "Profile photo",
      undefined,
      [
        { text: "Take photo", onPress: () => resolve("camera") },
        { text: "Choose from library", onPress: () => resolve("library") },
        { text: "Cancel", style: "cancel", onPress: () => resolve(null) }
      ],
      { cancelable: true, onDismiss: () => resolve(null) }
    );
  });
}

/**
 * Asks for a camera shot or a library photo, cropped square. Resolves to null
 * if the person cancels; throws with a readable message if access is denied.
 */
export async function pickAvatar(): Promise<ImagePicker.ImagePickerAsset | null> {
  const source = await chooseSource();
  if (!source) return null;
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.5 };

  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error("Allow camera access in Settings to take a photo.");
    const result = await ImagePicker.launchCameraAsync(options);
    return result.canceled ? null : (result.assets[0] ?? null);
  }

  const result = await ImagePicker.launchImageLibraryAsync(options);
  return result.canceled ? null : (result.assets[0] ?? null);
}

/** Uploads the picked photo and saves it on the profile. */
export async function saveAvatar(userId: string, asset: ImagePicker.ImagePickerAsset) {
  const body = await (await fetch(asset.uri)).arrayBuffer();
  const type = asset.mimeType && allowedTypes.includes(asset.mimeType) ? asset.mimeType : "image/jpeg";
  return uploadAvatar(supabase, userId, body, type);
}
