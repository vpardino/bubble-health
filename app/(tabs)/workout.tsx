import { router } from "expo-router";
import { List, Play } from "lucide-react-native";
import { useApp } from "../../src/services/app";
import {
  Screen,
  Card,
  T,
  Btn,
  Heading,
  LinkRow,
  Empty,
} from "../../src/components/ui";
import { useWorkoutActions } from "../../src/features/workoutActions";
export default function Workout() {
  const a = useApp(),
    { begin } = useWorkoutActions();
  return (
    <Screen title="Workout">
      <Card>
        <T bold size={22}>
          Open workout
        </T>
        <T muted>
          Choose your exercises as you train. Every set is saved on this device.
        </T>
        <Btn
          icon={Play}
          label={a.active ? "Resume current session" : "Start open workout"}
          onPress={() => begin(null)}
        />
      </Card>
      <Heading
        title="Train from a routine"
        action="Plan"
        onPress={() => router.push("/plan")}
      />
      {a.plans.length ? (
        a.plans.map((p) => (
          <LinkRow
            key={p.id}
            title={p.name}
            sub={p.items.length + " exercises"}
            onPress={() => begin(p)}
          />
        ))
      ) : (
        <Empty
          title="No routines yet"
          body="Pick a template in Plan to build your weekly program."
        />
      )}
      <LinkRow
        icon={List}
        title="Exercise library"
        onPress={() => router.push("/exercises")}
      />
    </Screen>
  );
}
