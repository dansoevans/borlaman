import { Avatar, Badge, Button, StatusChip } from "@borlaman/ui";
import { Link } from "expo-router";
import { Bell, CalendarPlus, History, MapPinned } from "lucide-react-native";
import { Text, View } from "react-native";

export default function ClientHomeScreen() {
  return (
    <View className="flex-1 bg-stone-50 px-5 pt-16 dark:bg-slate-950">
      <View className="mb-6 flex-row items-center justify-between">
        <View className="flex-row items-center gap-3">
          <Avatar name="Borlaman Resident" />
          <View>
            <Text className="text-sm text-stone-600 dark:text-slate-400">Good day</Text>
            <Text className="text-xl font-bold text-stone-950 dark:text-slate-50">Borlaman Resident</Text>
          </View>
        </View>
        <Bell color="#047857" />
      </View>

      <View className="rounded-2xl bg-emerald-700 p-5">
        <Text className="text-2xl font-bold text-white">Schedule a pickup</Text>
        <Text className="mt-2 text-emerald-50">Book waste collection and track your collector in real time.</Text>
        <Link href="/(tabs)/new-request" asChild>
          <Button className="mt-5 bg-white" variant="secondary" icon={CalendarPlus}>
            New pickup
          </Button>
        </Link>
      </View>

      <View className="my-6 flex-row gap-3">
        <View className="flex-1 rounded-xl bg-white p-4 dark:bg-slate-900">
          <Text className="text-2xl font-bold text-stone-950 dark:text-slate-50">0</Text>
          <Text className="text-sm text-stone-600 dark:text-slate-400">Active</Text>
        </View>
        <View className="flex-1 rounded-xl bg-white p-4 dark:bg-slate-900">
          <Text className="text-2xl font-bold text-stone-950 dark:text-slate-50">0</Text>
          <Text className="text-sm text-stone-600 dark:text-slate-400">Completed</Text>
        </View>
      </View>

      <View className="gap-3">
        <Text className="text-lg font-bold text-stone-950 dark:text-slate-50">Quick actions</Text>
        <View className="flex-row gap-3">
          <Link href="/(tabs)/history" asChild>
            <Button variant="secondary" icon={History}>History</Button>
          </Link>
          <Badge className="bg-white"><MapPinned size={14} /> Track</Badge>
        </View>
        <View className="rounded-xl bg-white p-4 dark:bg-slate-900">
          <StatusChip status="pending" />
          <Text className="mt-3 font-semibold text-stone-950 dark:text-slate-50">No upcoming pickups yet</Text>
          <Text className="mt-1 text-sm text-stone-600 dark:text-slate-400">Your next confirmed pickup will appear here.</Text>
        </View>
      </View>
    </View>
  );
}
