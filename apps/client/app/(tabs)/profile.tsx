import { Button } from "@borlaman/ui";
import { signOut } from "@borlaman/shared";
import { router } from "expo-router";
import { Text, View } from "react-native";
import { supabase } from "../../lib/supabase";

export default function ProfileScreen() {
  async function handleSignOut() {
    await signOut(supabase);
    router.replace("/(auth)/login");
  }

  return (
    <View className="flex-1 bg-stone-50 px-5 pt-16 dark:bg-slate-950">
      <Text className="text-2xl font-bold text-stone-950 dark:text-slate-50">Profile</Text>
      <Text className="mt-2 text-stone-600 dark:text-slate-400">Manage your Borlaman account details.</Text>
      <Button className="mt-8" variant="danger" onPress={handleSignOut}>
        Sign out
      </Button>
    </View>
  );
}
