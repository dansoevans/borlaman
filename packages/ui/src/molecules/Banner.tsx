import { clsx } from "clsx";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react-native";
import { Text, View } from "react-native";
import { colors } from "../tokens";

type Tone = "info" | "warning" | "danger" | "success";

const styles: Record<Tone, { box: string; title: string; body: string; color: string; Icon: typeof Info }> = {
  info: { box: "bg-sky-50 border-sky-100 dark:bg-sky-950 dark:border-sky-900", title: "text-sky-900 dark:text-sky-100", body: "text-sky-800 dark:text-sky-200", color: colors.info, Icon: Info },
  warning: { box: "bg-amber-50 border-amber-200 dark:bg-amber-950 dark:border-amber-900", title: "text-amber-900 dark:text-amber-100", body: "text-amber-800 dark:text-amber-200", color: colors.warning, Icon: AlertTriangle },
  danger: { box: "bg-rose-50 border-rose-100 dark:bg-rose-950 dark:border-rose-900", title: "text-rose-900 dark:text-rose-100", body: "text-rose-800 dark:text-rose-200", color: colors.danger, Icon: XCircle },
  success: { box: "bg-emerald-50 border-emerald-100 dark:bg-emerald-950 dark:border-emerald-900", title: "text-emerald-900 dark:text-emerald-100", body: "text-emerald-800 dark:text-emerald-200", color: colors.brand, Icon: CheckCircle2 }
};

export function Banner({ tone = "info", title, body, className }: { tone?: Tone; title?: string; body: string; className?: string }) {
  const s = styles[tone];
  return (
    <View className={clsx("flex-row gap-3 rounded-2xl border p-4", s.box, className)}>
      <s.Icon size={20} color={s.color} />
      <View className="flex-1">
        {title ? <Text className={clsx("mb-0.5 text-[15px] font-semibold", s.title)}>{title}</Text> : null}
        <Text className={clsx("text-sm leading-5", s.body)}>{body}</Text>
      </View>
    </View>
  );
}
