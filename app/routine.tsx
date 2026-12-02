import { useState } from "react";
import { View, Pressable } from "react-native";
import { randomUUID } from "expo-crypto";
import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Play,
  Plus,
  Trash2,
} from "lucide-react-native";
import { useApp, useAction } from "../src/services/app";
import { useTheme } from "../src/theme";
import { draftKey, routineDraft } from "../src/features/routineDraft";
import { weekdays, useWorkoutActions } from "../src/features/workoutActions";
import { planSchema, type Plan } from "../src/domain/model";
import { displayLoad, rounded, toKg } from "../src/domain/metrics";
import {
  Screen,
  Heading,
  Row,
  Btn,
  Field,
  NumberField,
  IconBtn,
  Card,
  T,
  Confirm,
} from "../src/components/ui";
export default function Routine() {
  const a = useApp(),
    act = useAction(),
    c = useTheme(),
    { begin } = useWorkoutActions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [confirm, setConfirm] = useState(false);
  const repo = a.repo!,
    saved = a.plans.find((p) => p.id === id),
    key = draftKey(id),
    draft = repo.draft(key, routineDraft),
    p: Plan = draft ?? saved ?? { id, name: "", days: [], items: [] },
    unit = a.settings.unit;
  function edit(fn: (v: Plan) => void) {
    act(() =>
      repo.transaction(() => {
        const next: Plan = JSON.parse(JSON.stringify(p));
        fn(next);
        repo.putDraft(key, next);
      }),
    );
  }
  function save() {
    const result = planSchema.safeParse(p);
    if (!result.success)
      throw new Error(
        "Name your routine, add an exercise, and check its targets (1–40 sets, 1–999 reps, 0–1800 seconds rest).",
      );
    repo.transaction(() => {
      repo.write("plan", id, result.data);
      repo.clearDraft(key);
    });
    router.back();
  }
  return (
    <Screen title={saved ? "Edit routine" : "New routine"} back>
      <Field
        label="Routine name"
        placeholder="e.g. Upper body"
        value={p.name}
        maxLength={100}
        onChangeText={(v) =>
          edit((d) => {
            d.name = v;
          })
        }
      />
      <Heading title="Schedule" />
      <Row wrap>
        {weekdays.map((w, i) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: p.days.includes(i) }}
            onPress={() =>
              edit((d) => {
                d.days = d.days.includes(i)
                  ? d.days.filter((x) => x !== i)
                  : [...d.days, i].sort();
              })
            }
            key={w}
            style={{
              paddingHorizontal: 12,
              minHeight: 48,
              justifyContent: "center",
              borderRadius: 12,
              backgroundColor: p.days.includes(i) ? c.tint : c.surface,
            }}
          >
            <T accent={p.days.includes(i)}>{w}</T>
          </Pressable>
        ))}
      </Row>
      <Heading title="Exercise targets" />
      {p.items.map((item, i) => (
        <Card key={item.exercise.id + "-" + i}>
          <T bold>{item.exercise.name}</T>
          <Row wrap>
            {(["sets", "reps", "rest", "kg"] as const)
              .filter((k) => k !== "kg" || item.exercise.load !== "bodyweight")
              .map((k) => (
                <View key={k} style={{ minWidth: 90, flex: 1 }}>
                  <NumberField
                    label={
                      k === "kg"
                        ? "Load (" + unit + ")"
                        : k === "rest"
                          ? "Rest (sec)"
                          : k === "sets"
                            ? "Sets"
                            : "Reps"
                    }
                    decimal={k === "kg"}
                    value={
                      k === "kg" && item.kg !== null
                        ? rounded(displayLoad(item.kg, unit))
                        : item[k]
                    }
                    onValue={(n) =>
                      edit((d) => {
                        if (k === "kg")
                          d.items[i].kg = n === null ? null : toKg(n, unit);
                        else d.items[i][k] = n ?? 0;
                      })
                    }
                  />
                </View>
              ))}
          </Row>
          <Row>
            <IconBtn
              icon={ArrowUp}
              label="Move exercise up"
              disabled={i === 0}
              onPress={() =>
                edit((d) => {
                  [d.items[i - 1], d.items[i]] = [d.items[i], d.items[i - 1]];
                })
              }
            />
            <IconBtn
              icon={ArrowDown}
              label="Move exercise down"
              disabled={i === p.items.length - 1}
              onPress={() =>
                edit((d) => {
                  [d.items[i + 1], d.items[i]] = [d.items[i], d.items[i + 1]];
                })
              }
            />
            <IconBtn
              icon={Trash2}
              label="Remove exercise"
              onPress={() =>
                edit((d) => {
                  d.items.splice(i, 1);
                })
              }
            />
          </Row>
        </Card>
      ))}
      <Btn
        kind="secondary"
        icon={Plus}
        label="Add exercise"
        onPress={() =>
          act(() => {
            repo.transaction(() => repo.putDraft(key, p));
            router.push({ pathname: "/exercises", params: { plan: id } });
          })
        }
      />
      <Btn label="Save routine" onPress={() => act(save)} />
      {saved && (
        <>
          <Btn
            icon={Play}
            kind="secondary"
            label="Start saved routine"
            onPress={() => begin(saved)}
          />
          <Btn
            icon={Copy}
            kind="secondary"
            label="Duplicate routine"
            onPress={() =>
              act(() => {
                const copy = {
                  ...planSchema.parse(p),
                  id: randomUUID(),
                  name: (p.name + " copy").slice(0, 100),
                };
                repo.save("plan", copy.id, copy);
                router.replace({
                  pathname: "/routine",
                  params: { id: copy.id },
                });
              })
            }
          />
          <Btn
            kind="danger"
            label="Delete routine"
            onPress={() => setConfirm(true)}
          />
        </>
      )}
      {draft && (
        <Btn
          kind="secondary"
          label="Discard unsaved edits"
          onPress={() =>
            act(() => {
              repo.transaction(() => repo.clearDraft(key));
              router.back();
            })
          }
        />
      )}
      {confirm && (
        <Confirm
          title="Delete this routine?"
          detail="Completed workouts keep their original exercises and sets."
          accept="Delete routine"
          onClose={() => setConfirm(false)}
          onAccept={() =>
            act(() => {
              repo.transaction(() => {
                repo.write("plan", id, null);
                repo.clearDraft(key);
              });
              router.back();
            })
          }
        />
      )}
    </Screen>
  );
}
