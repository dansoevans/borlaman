import { AccordionItem, Appear, Screen, ScreenHeader, SettingsGroup } from "@borlaman/ui";
import { router } from "expo-router";

const sections = [
  {
    title: "Getting jobs",
    items: [
      {
        title: "How do I get requests?",
        body: "Go online on Home. Open requests for your business show under Requests with how far away they are. Tap one, then Accept pickup."
      },
      {
        title: "What does the Route tab show?",
        body: "All your active stops on one map, in a sensible order. Tap a stop for directions in Apple Maps or Google Maps."
      }
    ]
  },
  {
    title: "On a pickup",
    items: [
      {
        title: "What are the steps?",
        body: "Confirm the pickup, tap Start navigation when you set off and I've arrived when you get there. Then weigh the waste, add photos and tap Record pickup."
      },
      {
        title: "How does the resident pay?",
        body: "Tap Request payment. They pay in the app with mobile money or card, or hand you cash and you tap Paid in cash."
      },
      {
        title: "Can I message the resident?",
        body: "Yes. Open the pickup and tap Message. Your chat stays with that pickup."
      },
      {
        title: "What if I can't make it?",
        body: "Open the pickup and tap Can't make it. It goes back on the feed for another collector, and the resident is told. You can do this until you record the pickup."
      },
      {
        title: "What if nobody's there?",
        body: "Wait 5 minutes after you tap I've arrived, so the resident has time to come out. Then tap Can't collect, then Nobody's here. The pickup is closed as missed and the resident can book again."
      }
    ]
  },
  {
    title: "Earnings and ratings",
    items: [
      {
        title: "Where do I see what I've earned?",
        body: "Home shows today, this week and all time. Your profile shows totals and recent reviews."
      },
      {
        title: "How do ratings work?",
        body: "Residents rate each completed pickup from 1 to 5 stars. Your average shows on your profile."
      }
    ]
  }
];

export default function CollectorHelpScreen() {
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
