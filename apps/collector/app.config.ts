import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * Adds build-time values that app.json can't read from the environment.
 *
 * GOOGLE_MAPS_ANDROID_API_KEY: the Maps SDK for Android key. Android maps are
 * blank without it (Expo Go uses its own key, so development hides this). iOS
 * uses Apple Maps and needs no key. Restrict the key to this app's package
 * name and signing certificate in Google Cloud.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const mapsKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY ?? process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;

  if (!mapsKey && process.env.EAS_BUILD_PROFILE === "production") {
    throw new Error("GOOGLE_MAPS_ANDROID_API_KEY is not set, so maps would be blank on Android.");
  }

  return {
    ...config,
    android: {
      ...config.android,
      config: {
        ...config.android?.config,
        ...(mapsKey ? { googleMaps: { apiKey: mapsKey } } : {})
      }
    }
  } as ExpoConfig;
};
