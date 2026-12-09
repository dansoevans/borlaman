import { AccordionItem, Appear, Screen, ScreenHeader, SettingsGroup } from "@borlaman/ui";
import { router } from "expo-router";

const sections = [
  {
    title: "Booking",
    items: [
      {
        title: "How do I book a pickup?",
        body: "Tap Book a pickup on Home. Choose the waste type and bin size, then a day and time. You see the estimate before you confirm."
      },
      {
        title: "How is the price worked out?",
        body: "The estimate comes from your bin size. At pickup the collector weighs the waste, and the final price is the weight times their rate per kg."
      },
      {
        title: "Can I change or cancel a pickup?",
        body: "Open the pickup and tap Reschedule or Cancel. You can change it until the collector sets off."
      }
    ]
  },
  {
    title: "On the day",
    items: [
      {
        title: "How do I track my collector?",
        body: "When they're on the way, open the pickup to see them move on the map, check the arrival time and message them."
      },
      {
        title: "How do I pay?",
        body: "After the pickup, pay in the app with mobile money or card, or hand cash to the collector. They confirm cash in their app."
      },
      {
        title: "The collector didn't come",
        body: "If your collector can't make it, your pickup goes back out and another collector can take it. We'll let you know. If they're just late, message them from the pickup page. You only pay for pickups that happen."
      },
      {
        title: "What if I miss the collector?",
        body: "We'll alert you when your collector arrives. They wait at least 5 minutes for you. If nobody comes out, the pickup is closed as missed and you can book again."
      }
    ]
  },
  {
    title: "Your account",
    items: [
      {
        title: "Who can see my details?",
        body: "Only the collector who takes your pickup sees your address and phone number, and only for that pickup."
      },
      {
        title: "Can I use a different phone number?",
        body: "Your account is tied to the number you verified by SMS. Signing in with another number starts a new account."
      }
    ]
  }
];

export default function HelpScreen() {
  return (
    <Screen>
      <ScreenHeader
        title="Help and FAQ"
        onBack={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/profile"))}
      />
      {sections.map((section, index) => (
        <Appear key={section.title} index={index}>
          <SettingsGroup title={section.title} className={index === 0 ? "mt-0" : undefined}>
            {section.items.map((item) => (
              <AccordionItem key={item.title} title={item.title} body={item.body} />
            ))}
          </SettingsGroup>
        </Appear>
      ))}
    </Screen>
  );
}
