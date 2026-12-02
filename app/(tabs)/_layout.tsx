import { Tabs } from "expo-router";
import {
  House,
  CalendarDays,
  Dumbbell,
  ChartNoAxesColumnIncreasing,
  UserRound,
} from "lucide-react-native";
import { useTheme } from "../../src/theme";
const tabs = [
  { name: "index", title: "Home", icon: House },
  { name: "plan", title: "Plan", icon: CalendarDays },
  { name: "workout", title: "Workout", icon: Dumbbell },
  { name: "progress", title: "Progress", icon: ChartNoAxesColumnIncreasing },
  { name: "profile", title: "Profile", icon: UserRound },
];
export default function Layout() {
  const c = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.muted,
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
        tabBarStyle: { backgroundColor: c.bg, borderTopColor: c.line },
        sceneStyle: { backgroundColor: c.bg },
        tabBarHideOnKeyboard: true,
      }}
    >
      {tabs.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color, size }) => (
              <t.icon color={color} size={size} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
