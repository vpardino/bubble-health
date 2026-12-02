import { useState } from "react";
import { View } from "react-native";
import { randomUUID } from "expo-crypto";
import { router } from "expo-router";
import { CalendarDays, CopyPlus, Plus, List } from "lucide-react-native";
import { useApp, useAction } from "../../src/services/app";
import { useWorkoutActions, weekdays } from "../../src/features/workoutActions";
import { templates, copyTemplate } from "../../src/domain/templates";
import { weekday } from "../../src/domain/metrics";
import {
  Screen,
  Choice,
  Card,
  T,
  LinkRow,
  Btn,
  Heading,
  Empty,
} from "../../src/components/ui";
export default function PlanTab() {
  const a = useApp(),
    act = useAction(),
    { begin } = useWorkoutActions();
  const [mode, setMode] = useState<"Routines" | "Schedule" | "Templates">(
      "Routines",
    ),
    [day, setDay] = useState(weekdays[weekday(new Date())]);
  const plans =
    mode === "Schedule"
      ? a.plans.filter((p) => p.days.includes(weekdays.indexOf(day)))
      : a.plans;
  return (
    <Screen title="Plan">
      <Choice
        values={["Routines", "Schedule", "Templates"] as const}
        value={mode}
        onChange={setMode}
      />
      {mode === "Schedule" && (
        <Choice
          label="Training day"
          values={weekdays}
          value={day}
          onChange={setDay}
        />
      )}
      {mode === "Templates" ? (
        <>
          <Heading title="Starting programs" />
          {templates.map((t, i) => (
            <Card key={t.name}>
              <T bold size={20}>
                {t.name}
              </T>
              <T muted>
                {t.days
                  .map(
                    (d) =>
                      d.days.map((x) => weekdays[x]).join(" / ") +
                      " · " +
                      d.exercises.length +
                      " exercises",
                  )
                  .join("\n")}
              </T>
              <Btn
                icon={CopyPlus}
                kind="secondary"
                label={"Use " + t.name + " template"}
                onPress={() =>
                  act(() => {
                    const plans = copyTemplate(i, randomUUID, a.settings.rest);
                    a.repo!.transaction(() =>
                      plans.forEach((p) => a.repo!.write("plan", p.id, p)),
                    );
                    setMode("Routines");
                    a.notify(
                      plans.length === 1
                        ? "Routine added to your plan."
                        : plans.length + " routines added to your plan.",
                    );
                  })
                }
              />
            </Card>
          ))}
        </>
      ) : (
        <>
          <Heading
            title={mode === "Schedule" ? day + " schedule" : "Your routines"}
          />
          {plans.map((p) => (
            <LinkRow
              key={p.id}
              title={p.name}
              sub={
                p.items.length +
                " exercises · " +
                (p.days.length
                  ? p.days.map((i) => weekdays[i]).join(", ")
                  : "Unscheduled")
              }
              onPress={() =>
                router.push({ pathname: "/routine", params: { id: p.id } })
              }
            />
          ))}
          {!plans.length && (
            <Empty
              title={
                mode === "Schedule"
                  ? "No routine scheduled"
                  : "Build your training week"
              }
              body="Create a routine or use an editable program from Templates."
            />
          )}
          <Btn
            label="Create routine"
            icon={Plus}
            onPress={() =>
              router.push({
                pathname: "/routine",
                params: { id: randomUUID() },
              })
            }
          />
          {mode === "Schedule" && (
            <Btn
              kind="secondary"
              label="Start unscheduled workout"
              icon={CalendarDays}
              onPress={() => begin(null)}
            />
          )}
          <View style={{ marginTop: 8 }}>
            <LinkRow
              title="Exercise library"
              icon={List}
              sub={a.exercises.length + " exercises"}
              onPress={() => router.push("/exercises")}
            />
          </View>
        </>
      )}
    </Screen>
  );
}
