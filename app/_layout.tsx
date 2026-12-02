import { Stack, type ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { View, Text, Button } from "react-native";
import { Provider, useApp } from "../src/services/app";
import { Loading, Notice, Screen, Btn, T } from "../src/components/ui";
import { useTheme } from "../src/theme";
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, padding: 32, justifyContent: "center" }}>
      <Text>
        Unable to open your training log. Your saved workouts are still on this
        device.
      </Text>
      <Button title="Try again" onPress={retry} />
    </View>
  );
}
function Navigation() {
  const a = useApp(),
    c = useTheme();
  if (a.bootError)
    return (
      <Screen title="Couldn’t restore your account">
        <T>{a.bootError}</T>
        <Btn label="Try again" onPress={a.retryBoot} />
      </Screen>
    );
  if (!a.ready) return <Loading />;
  if (a.needsRestore && !a.recovery)
    return (
      <Screen title="Restoring your log">
        <T>
          {!a.online
            ? "Connect once on this device to restore your cloud profile."
            : a.cloudError || "Checking for your saved profile and workouts…"}
        </T>
        <Btn
          label="Retry connection"
          disabled={a.busy}
          onPress={() => void a.refresh()}
        />
        <Btn
          kind="secondary"
          label="Back to sign in"
          onPress={() =>
            void a
              .logout()
              .catch(() => a.notify("Unable to sign out. Try again."))
          }
        />
      </Screen>
    );
  return (
    <>
      <StatusBar style={c.isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: c.bg },
          animation: "fade",
        }}
      >
        <Stack.Protected guard={!a.user || a.recovery}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={!!a.user && !a.profile && !a.recovery}>
          <Stack.Screen name="(onboarding)" />
        </Stack.Protected>
        <Stack.Protected guard={!!a.user && !!a.profile && !a.recovery}>
          {[
            "(tabs)",
            "exercises",
            "routine",
            "workout-session",
            "history",
            "summary",
            "profile-edit",
            "sync",
          ].map((name) => (
            <Stack.Screen key={name} name={name} />
          ))}
        </Stack.Protected>
        <Stack.Screen name="auth-callback" />
      </Stack>
      <Notice />
    </>
  );
}
export default function Root() {
  return (
    <SafeAreaProvider>
      <Provider>
        <Navigation />
      </Provider>
    </SafeAreaProvider>
  );
}
