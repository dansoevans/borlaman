import { Camera, Pencil } from "lucide-react-native";
import type { ReactNode } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { ZoomIn } from "react-native-reanimated";
import { Avatar } from "../atoms/Avatar";
import { MotionView, PressableScale, useCountUp } from "../motion";
import { colors, shadow } from "../tokens";

export interface ProfileStat {
  label: string;
  value: number;
  /** Formats the counted-up number; defaults to a whole number. */
  format?: ((value: number) => string) | undefined;
}

function Stat({ stat }: { stat: ProfileStat }) {
  const shown = useCountUp(stat.value, 900);
  const text = stat.format ? stat.format(shown) : Math.round(shown).toLocaleString();
  return (
    <View className="flex-1 items-center px-1">
      <Text className="text-xl font-bold text-white" numberOfLines={1} adjustsFontSizeToFit>
        {text}
      </Text>
      <Text className="mt-0.5 text-[12px] font-medium text-emerald-100/80" numberOfLines={1}>
        {stat.label}
      </Text>
    </View>
  );
}

/**
 * The top of a profile page: a brand panel with the photo (tap to change it),
 * name, a short line under it, badges and a row of counted-up stats.
 */
export function ProfileHero({
  name,
  subtitle,
  avatarUri,
  onAvatarPress,
  uploading = false,
  onEdit,
  badges,
  stats = []
}: {
  name: string;
  subtitle?: string | null | undefined;
  avatarUri?: string | null | undefined;
  onAvatarPress?: (() => void) | undefined;
  uploading?: boolean | undefined;
  onEdit?: (() => void) | undefined;
  badges?: ReactNode | undefined;
  stats?: ProfileStat[] | undefined;
}) {
  const photo = (
    <View>
      <View className="rounded-full border-4 border-white/25">
        <Avatar name={name || "B"} uri={avatarUri ?? null} size={84} />
      </View>
      {uploading ? (
        <View className="absolute inset-1 items-center justify-center rounded-full bg-black/40">
          <ActivityIndicator color={colors.white} />
        </View>
      ) : null}
      {onAvatarPress ? (
        <MotionView
          entering={ZoomIn.delay(250).springify().damping(14)}
          className="absolute -bottom-0.5 -right-0.5 h-8 w-8 items-center justify-center rounded-full border-2 border-emerald-800 bg-white"
        >
          <Camera size={15} color={colors.brand} />
        </MotionView>
      ) : null}
    </View>
  );

  return (
    <View className="overflow-hidden rounded-[28px] bg-emerald-800 px-5 pb-5 pt-6" style={shadow.raised}>
      {/* Soft shapes give the panel some depth without an image. */}
      <View className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-emerald-600/40" />
      <View className="absolute -left-10 top-24 h-32 w-32 rounded-full bg-emerald-950/30" />

      {onEdit ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Edit profile"
          onPress={onEdit}
          haptics="selection"
          scaleTo={0.92}
          className="absolute right-4 top-4 flex-row items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5"
        >
          <Pencil size={13} color={colors.white} />
          <Text className="text-[13px] font-semibold text-white">Edit</Text>
        </PressableScale>
      ) : null}

      <View className="items-center">
        {onAvatarPress ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Change profile photo"
            onPress={onAvatarPress}
            disabled={uploading}
            haptics="light"
            scaleTo={0.94}
          >
            {photo}
          </PressableScale>
        ) : (
          photo
        )}
        <Text className="mt-3 text-center text-2xl font-bold tracking-tight text-white" numberOfLines={1}>
          {name || "Your name"}
        </Text>
        {subtitle ? (
          <Text className="mt-0.5 text-center text-[14px] text-emerald-100/90" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
        {badges ? <View className="mt-3 flex-row flex-wrap items-center justify-center gap-2">{badges}</View> : null}
      </View>

      {stats.length > 0 ? (
        <View className="mt-5 flex-row items-center rounded-2xl bg-white/10 py-3.5">
          {stats.map((stat, index) => (
            <View key={stat.label} className="flex-1 flex-row items-center">
              {index > 0 ? <View className="h-8 w-px bg-white/15" /> : null}
              <Stat stat={stat} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** A small translucent pill for the hero's badge row. */
export function HeroBadge({ icon, children }: { icon?: ReactNode; children: string }) {
  return (
    <View className="flex-row items-center gap-1 rounded-full bg-white/15 px-2.5 py-1">
      {icon}
      <Text className="text-xs font-semibold text-white">{children}</Text>
    </View>
  );
}
