import { formatGhs, formatPickupDate, wasteTypeLabels, type PickupRequest } from "@borlaman/shared";
import { CalendarClock, ChevronRight, MapPin } from "lucide-react-native";
import { Text, View } from "react-native";
import { Card } from "../atoms/Card";
import { StatusChip } from "../molecules/StatusChip";
import { colors } from "../tokens";

/** The pickup summary used in every list in both apps. */
export function RequestCard({
  request,
  onPress,
  showPrice = true
}: {
  request: PickupRequest;
  onPress?: (() => void) | undefined;
  showPrice?: boolean | undefined;
}) {
  const price = request.final_price ?? request.estimated_price;
  const types = (request.waste_types ?? []).map((type) => wasteTypeLabels[type] ?? type).join(", ");
  return (
    <Card onPress={onPress} accessibilityLabel={`Pickup ${formatPickupDate(request.scheduled_date)} at ${request.scheduled_time}`}>
      <View className="flex-row items-center justify-between">
        <StatusChip status={request.status} />
        {showPrice && price ? (
          <Text className="text-[15px] font-bold text-stone-900 dark:text-stone-50">
            {request.final_price ? "" : "~"}{formatGhs(Number(price))}
          </Text>
        ) : null}
      </View>
      <View className="mt-4 flex-row items-center gap-2">
        <CalendarClock size={16} color={colors.brand} />
        <Text className="text-base font-semibold text-stone-900 dark:text-stone-50">
          {formatPickupDate(request.scheduled_date)} · {request.scheduled_time}
        </Text>
      </View>
      <View className="mt-2 flex-row items-start gap-2">
        <MapPin size={16} color={colors.textSubtle} />
        <Text className="flex-1 text-sm text-stone-500 dark:text-stone-400" numberOfLines={1}>
          {request.pickup_address}
        </Text>
      </View>
      {types ? (
        <View className="mt-4 flex-row items-center justify-between border-t border-stone-100 pt-3 dark:border-stone-800">
          <Text className="text-[13px] text-stone-500 dark:text-stone-400" numberOfLines={1}>
            {types}
            {request.bin_size ? ` · ${request.bin_size} bin` : ""}
          </Text>
          {onPress ? <ChevronRight size={18} color={colors.textSubtle} /> : null}
        </View>
      ) : null}
    </Card>
  );
}
