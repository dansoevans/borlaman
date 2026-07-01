import { requestStatusLabels, type RequestStatus } from "@borlaman/shared";
import { Text, View } from "react-native";

const classes: Record<RequestStatus, string> = {
  pending: "bg-amber-100 text-amber-900",
  assigned: "bg-blue-100 text-blue-900",
  accepted: "bg-blue-100 text-blue-900",
  on_the_way: "bg-violet-100 text-violet-900",
  arrived: "bg-sky-100 text-sky-900",
  picked_up: "bg-amber-100 text-amber-900",
  awaiting_payment: "bg-amber-100 text-amber-900",
  completed: "bg-emerald-100 text-emerald-900",
  cancelled: "bg-rose-100 text-rose-900"
};

export function StatusChip({ status }: { status: RequestStatus }) {
  const [bg = "bg-stone-100", text = "text-stone-900"] = classes[status].split(" ");

  return (
    <View className={`self-start rounded-full px-3 py-1 ${bg}`}>
      <Text className={`text-xs font-semibold ${text}`}>{requestStatusLabels[status]}</Text>
    </View>
  );
}
