import { logCollectorLocation, updateCollectorLocation, type LocationPoint } from "@borlaman/shared";
import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import * as TaskManager from "expo-task-manager";
import { Alert, Platform } from "react-native";
import { supabase } from "./supabase";

/**
 * Shares the collector's position while they're on the way to a pickup, even
 * with the screen locked or another app (like Google Maps) in front.
 *
 * Uses a background location task when the collector allows "Always" /
 * "Allow all the time". If they don't (or in Expo Go, which can't run
 * background tasks), it falls back to sharing only while the app is open.
 *
 * The task is defined when this file is imported, so app/_layout imports it:
 * the OS can wake the app to deliver locations before any screen mounts.
 */

export const TRACKING_TASK = "borlaman-collector-tracking";
export type TrackingMode = "background" | "foreground" | "denied";

const ACTIVE_KEY = "borlaman.tracking-active";
const DISCLOSURE_KEY = "borlaman.background-location-ok";
const LOG_EVERY_MS = 30_000;
const STATUS_CHECK_EVERY_MS = 120_000;
const trackingStatuses = ["on_the_way", "arrived"];
// Readable while the phone is locked, so a relaunched task knows the job.
const storeOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };

interface ActiveJob {
  collectorId: string;
  requestId: string;
}

let active: ActiveJob | null = null;
let mode: TrackingMode | null = null;
let foregroundWatch: Location.LocationSubscription | null = null;
let lastLoggedAt = 0;
let lastStatusCheckAt = 0;
const listeners = new Set<(point: LocationPoint) => void>();

function toPoint(location: Location.LocationObject): LocationPoint {
  return {
    lat: location.coords.latitude,
    lng: location.coords.longitude,
    heading: location.coords.heading,
    speed: location.coords.speed,
    updated_at: new Date(location.timestamp).toISOString()
  };
}

async function loadActive(): Promise<ActiveJob | null> {
  if (active) return active;
  const saved = await SecureStore.getItemAsync(ACTIVE_KEY, storeOptions).catch(() => null);
  if (!saved) return null;
  try {
    active = JSON.parse(saved) as ActiveJob;
  } catch {
    active = null;
  }
  return active;
}

/** Sends a position: the live one clients watch, plus a log row every 30 s. */
async function handlePoint(point: LocationPoint) {
  listeners.forEach((listener) => listener(point));
  const job = await loadActive();
  if (!job) return;

  const now = Date.now();
  const writes: PromiseLike<unknown>[] = [updateCollectorLocation(supabase, job.collectorId, point)];
  if (now - lastLoggedAt >= LOG_EVERY_MS) {
    lastLoggedAt = now;
    writes.push(logCollectorLocation(supabase, job.collectorId, job.requestId, point));
  }
  await Promise.all(writes).catch(() => undefined);

  // Stop by itself once the pickup is over, even if the screen that started
  // tracking was closed.
  if (now - lastStatusCheckAt >= STATUS_CHECK_EVERY_MS) {
    lastStatusCheckAt = now;
    const { data, error } = await supabase.from("requests").select("status").eq("id", job.requestId).maybeSingle();
    if (!error && (!data || !trackingStatuses.includes(String(data.status)))) await stopTracking();
  }
}

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TRACKING_TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  const latest = data.locations[data.locations.length - 1]!;
  await handlePoint(toPoint(latest));
});

/** Explains background location before the system asks (Google Play requires this). */
function confirmDisclosure() {
  return new Promise<boolean>((resolve) => {
    Alert.alert(
      "Share your location on the way",
      `While you're on the way to a pickup, Borlaman shares your location with that client, even when the app is closed or the screen is locked. It stops when the pickup is finished.\n\nOn the next screen, choose "${
        Platform.OS === "android" ? "Allow all the time" : "Change to Always Allow"
      }".`,
      [
        { text: "Not now", style: "cancel", onPress: () => resolve(false) },
        { text: "Continue", onPress: () => resolve(true) }
      ],
      { cancelable: false }
    );
  });
}

async function hasBackgroundPermission() {
  const current = await Location.getBackgroundPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const seen = await SecureStore.getItemAsync(DISCLOSURE_KEY).catch(() => null);
  if (seen === "declined") return false;
  if (!(await confirmDisclosure())) {
    await SecureStore.setItemAsync(DISCLOSURE_KEY, "declined").catch(() => undefined);
    return false;
  }
  const asked = await Location.requestBackgroundPermissionsAsync();
  return asked.granted;
}

/**
 * Starts sharing for a job. Safe to call again for the same job: it returns
 * the current mode without asking again.
 */
export async function startTracking(collectorId: string, requestId: string): Promise<TrackingMode> {
  const foreground = await Location.requestForegroundPermissionsAsync();
  if (!foreground.granted) return "denied";

  const job = await loadActive();
  if (mode && job?.requestId === requestId && job.collectorId === collectorId) return mode;
  if (mode) await stopTracking();

  active = { collectorId, requestId };
  lastLoggedAt = 0;
  lastStatusCheckAt = Date.now();
  await SecureStore.setItemAsync(ACTIVE_KEY, JSON.stringify(active), storeOptions).catch(() => undefined);

  try {
    if ((await TaskManager.isAvailableAsync()) && (await hasBackgroundPermission())) {
      if (await Location.hasStartedLocationUpdatesAsync(TRACKING_TASK)) {
        await Location.stopLocationUpdatesAsync(TRACKING_TASK);
      }
      await Location.startLocationUpdatesAsync(TRACKING_TASK, {
        accuracy: Location.Accuracy.High,
        timeInterval: 10_000,
        distanceInterval: 15,
        activityType: Location.ActivityType.AutomotiveNavigation,
        pausesUpdatesAutomatically: false,
        showsBackgroundLocationIndicator: true,
        foregroundService: {
          notificationTitle: "Sharing your location",
          notificationBody: "The client can see you're on the way. Stops when the pickup is done.",
          notificationColor: "#047857"
        }
      });
      mode = "background";
      return mode;
    }
  } catch {
    // Expo Go and some devices can't run background tasks: share while open.
  }

  foregroundWatch = await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.High, timeInterval: 10_000, distanceInterval: 15 },
    (location) => void handlePoint(toPoint(location))
  );
  mode = "foreground";
  return mode;
}

export async function stopTracking() {
  foregroundWatch?.remove();
  foregroundWatch = null;
  try {
    if (await Location.hasStartedLocationUpdatesAsync(TRACKING_TASK)) {
      await Location.stopLocationUpdatesAsync(TRACKING_TASK);
    }
  } catch {
    // Not running.
  }
  active = null;
  mode = null;
  await SecureStore.deleteItemAsync(ACTIVE_KEY, storeOptions).catch(() => undefined);
}

/** Stops sharing if it's running for this pickup. */
export async function stopTrackingFor(requestId: string) {
  const job = await loadActive();
  if (job?.requestId === requestId) await stopTracking();
}

/** Every new position while tracking; returns an unsubscribe function. */
export function onTrackedLocation(listener: (point: LocationPoint) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Never keep sharing after the collector signs out.
supabase.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT") void stopTracking();
});
