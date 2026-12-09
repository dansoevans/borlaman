import { formatGhs, formatPickupDate, wasteTypeLabels, type PickupRequest } from "@borlaman/shared";
import { CalendarClock, ChevronRight, MapPin, Navigation } from "lucide-react-native";
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { Card } from "../atoms/Card";
import { StatusChip } from "../molecules/StatusChip";
import { colors } from "../tokens";

/** The pickup summary used in every list in both apps. */
export function RequestCard({
  request,
  onPress,
  showPrice = true,
  distance,
  footer
}: {
  request: PickupRequest;
  onPress?: (() => void) | undefined;
  showPrice?: boolean | undefined;
  /** e.g. "2.4 km" — shown as a pill next to the status. */
  distance?: string | null | undefined;
  footer?: ReactNode;
}) {
  const price = request.final_price ?? request.estimated_price;
  const types = (request.waste_types ?? []).map((type) => wasteTypeLabels[type] ?? type).join(", ");
  return (
    <Card onPress={onPress} accessibilityLabel={`Pickup ${formatPickupDate(request.scheduled_date)} at ${request.scheduled_time}`}>
      <View className="flex-row items-center gap-2">
        <StatusChip status={request.status} />
        {distance ? (
          <View className="flex-row items-center gap-1 rounded-full bg-stone-100 px-2 py-1 dark:bg-stone-800">
            <Navigation size={11} color={colors.textMuted} />
            <Text className="text-xs font-semibold text-stone-600 dark:text-stone-300">{distance}</Text>
          </View>
        ) : null}
        <View className="flex-1" />
        {showPrice && price ? (
          <Text className="text-[15px] font-bold text-stone-900 dark:text-stone-50">
            {request.final_price ? "" : "~"}
            {formatGhs(Number(price))}
          </Text>
        ) : null}
      </View>
      <View className="mt-3.5 flex-row items-center gap-2">
        <CalendarClock size={16} color={colors.brand} />
        <Text className="flex-1 text-base font-semibold text-stone-900 dark:text-stone-50" numberOfLines={1}>
          {formatPickupDate(request.scheduled_date)} · {request.scheduled_time}
        </Text>
        {onPress ? <ChevronRight size={18} color={colors.textSubtle} /> : null}
      </View>
      <View className="mt-1.5 flex-row items-start gap-2">
        <MapPin size={16} color={colors.textSubtle} />
        <Text className="flex-1 text-sm text-stone-500 dark:text-stone-400" numberOfLines={1}>
          {request.pickup_address}
        </Text>
      </View>
      {types ? (
        <Text className="mt-3 border-t border-stone-100 pt-3 text-[13px] text-stone-500 dark:border-stone-800 dark:text-stone-400" numberOfLines={1}>
          {types}
          {request.bin_size ? ` · ${request.bin_size} bin` : ""}
        </Text>
      ) : null}
      {footer}
    </Card>
  );
}
