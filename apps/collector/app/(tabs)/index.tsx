import { Badge, Button, StatusChip } from "@borlaman/ui";
import { MapPinned, Power, Route } from "lucide-react-native";
import { Text, View } from "react-native";

export default function CollectorDashboardScreen() {
  return (
    <View className="flex-1 bg-stone-50 px-5 pt-16 dark:bg-slate-950">
      <View className="mb-6 flex-row items-center justify-between">
        <View>
          <Text className="text-sm text-stone-600 dark:text-slate-400">Collector dashboard</Text>
          <Text className="text-2xl font-bold text-stone-950 dark:text-slate-50">Borlaman</Text>
        </View>
        <Badge>Offline</Badge>
      </View>

      <Button icon={Power}>Go online</Button>

      <View className="my-6 flex-row gap-3">
        <View className="flex-1 rounded-xl bg-white p-4 dark:bg-slate-900">
          <Text className="text-2xl font-bold text-stone-950 dark:text-slate-50">0</Text>
          <Text className="text-sm text-stone-600 dark:text-slate-400">Today</Text>
        </View>
        <View className="flex-1 rounded-xl bg-white p-4 dark:bg-slate-900">
          <Text className="text-2xl font-bold text-stone-950 dark:text-slate-50">GHS 0</Text>
          <Text className="text-sm text-stone-600 dark:text-slate-400">Earnings</Text>
        </View>
      </View>

      <View className="rounded-xl bg-white p-4 dark:bg-slate-900">
        <StatusChip status="pending" />
        <Text className="mt-3 text-lg font-bold text-stone-950 dark:text-slate-50">No active pickup</Text>
        <Text className="mt-1 text-sm text-stone-600 dark:text-slate-400">Accepted jobs and route previews will appear here.</Text>
        <View className="mt-4 flex-row gap-3">
          <Button className="flex-1" variant="secondary" icon={Route}>Routes</Button>
          <Button className="flex-1" variant="secondary" icon={MapPinned}>Map</Button>
        </View>
      </View>
    </View>
  );
}
