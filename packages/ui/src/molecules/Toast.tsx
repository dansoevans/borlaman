import { CheckCircle2, Info, XCircle } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { FadeInUp, FadeOutUp, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { haptic, MotionView } from "../motion";

type ToastTone = "success" | "error" | "info";
interface ToastItem {
  id: number;
  title: string;
  tone: ToastTone;
}

let nextId = 1;
const listeners = new Set<(toast: ToastItem) => void>();

/** Shows a short message at the top of the screen. Needs <ToastHost /> once in the root layout. */
export function showToast(title: string, tone: ToastTone = "success") {
  const toast = { id: nextId++, title, tone };
  haptic(tone === "error" ? "warning" : tone === "success" ? "success" : "light");
  listeners.forEach((listener) => listener(toast));
}

const icons = {
  success: [CheckCircle2, "#34D399"],
  error: [XCircle, "#FB7185"],
  info: [Info, "#7DD3FC"]
} as const;

export function ToastHost() {
  const insets = useSafeAreaInsets();
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const listener = (toast: ToastItem) => {
      setToasts((current) => [...current.slice(-2), toast]);
      setTimeout(() => setToasts((current) => current.filter((item) => item.id !== toast.id)), 2600);
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return (
    <View pointerEvents="none" className="absolute left-0 right-0 items-center gap-2 px-5" style={{ top: insets.top + 8 }}>
      {toasts.map((toast) => {
        const [Icon, tint] = icons[toast.tone];
        return (
          <MotionView
            key={toast.id}
            entering={FadeInUp.springify().damping(18)}
            exiting={FadeOutUp.duration(180)}
            layout={LinearTransition}
            className="flex-row items-center gap-2.5 rounded-full bg-stone-900 px-4 py-3 dark:bg-stone-100"
            style={{ shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 8 }}
          >
            <Icon size={18} color={tint} />
            <Text className="text-[15px] font-semibold text-white dark:text-stone-900">{toast.title}</Text>
          </MotionView>
        );
      })}
    </View>
  );
}


