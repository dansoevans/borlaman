import * as SecureStore from "expo-secure-store";

const KEY = "borlaman.welcome-seen";

/** Whether this device has already been through the welcome slides. */
export async function hasSeenWelcome() {
  try {
    return (await SecureStore.getItemAsync(KEY)) === "1";
  } catch {
    return false;
  }
}

export async function markWelcomeSeen() {
  try {
    await SecureStore.setItemAsync(KEY, "1");
  } catch {
    // Not saving it only means the slides show again next time.
  }
}
