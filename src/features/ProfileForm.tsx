import { useState } from "react";
import { randomUUID } from "expo-crypto";
import { router } from "expo-router";
import { z } from "zod";
import { useApp, useAction } from "../services/app";
import { profileSchema, goals, levels, type Profile } from "../domain/model";
import { displayLoad, toKg, rounded } from "../domain/metrics";
import {
  Btn,
  Card,
  Choice,
  Field,
  Heading,
  NumberField,
  Screen,
  T,
} from "../components/ui";
const draft = profileSchema.extend({
  name: z.string().max(100),
  weekly: z.number(),
  rest: z.number(),
  age: z.number().nullable(),
  height: z.number().nullable(),
  target: z.number().nullable(),
  current: z.number().nullable(),
});
export function ProfileForm({ setup = false }: { setup?: boolean }) {
  const a = useApp(),
    act = useAction();
  const repo = a.repo!;
  const [p, setP] = useState<Profile>(() =>
    setup ? (repo.draft("onboarding", draft) ?? a.settings) : a.settings,
  );
  const [error, setError] = useState("");
  function update<K extends keyof Profile>(k: K, v: Profile[K]) {
    const next = { ...p, [k]: v };
    setP(next);
    if (setup)
      act(() => repo.transaction(() => repo.putDraft("onboarding", next)));
  }
  function save() {
    const result = profileSchema.safeParse(p);
    if (!result.success) {
      setError(
        result.error.issues
          .map((i) => i.path.join(".") + " — " + i.message)
          .join("\n"),
      );
      return;
    }
    repo.transaction(() => {
      repo.write("profile", repo.owner, result.data);
      if (setup && p.current !== null) {
        const id = randomUUID();
        repo.write("measurement", id, {
          id,
          at: new Date().toISOString(),
          kg: p.current,
        });
      }
      repo.clearDraft("onboarding");
    });
    if (!setup) router.back();
  }
  return (
    <Screen
      title={setup ? "Set up your log" : "Fitness profile"}
      back={!setup}
      sub={setup ? "Personalize your workouts" : undefined}
    >
      <Field
        label="Your name"
        placeholder="First name"
        maxLength={100}
        value={p.name}
        onChangeText={(v) => update("name", v)}
      />
      <Choice
        label="Fitness goal"
        values={goals}
        value={p.goal}
        onChange={(v) => update("goal", v)}
      />
      <Choice
        label="Experience"
        values={levels}
        value={p.experience}
        onChange={(v) => update("experience", v)}
      />
      <Card>
        <NumberField
          label="Workout target per week (1–14)"
          value={p.weekly || null}
          onValue={(v) => update("weekly", v ?? 0)}
        />
        <Choice
          label="Weight unit"
          values={["kg", "lb"] as const}
          value={p.unit}
          onChange={(v) => update("unit", v)}
        />
      </Card>
      <Heading title="Optional measurements" />
      <NumberField
        label="Age (years)"
        value={p.age}
        onValue={(v) => update("age", v)}
      />
      <NumberField
        decimal
        label="Height (cm)"
        value={p.height}
        onValue={(v) => update("height", v)}
      />
      {(["current", "target"] as const)
        .filter((k) => setup || k === "target")
        .map((k) => (
          <NumberField
            key={k}
            decimal
            label={
              (k === "current" ? "Starting" : "Target") +
              " weight (" +
              p.unit +
              ")"
            }
            value={p[k] === null ? null : rounded(displayLoad(p[k]!, p.unit))}
            onValue={(v) => update(k, v === null ? null : toKg(v, p.unit))}
          />
        ))}
      {!!error && <T>{error}</T>}
      <Btn
        label={setup ? "Open my training log" : "Save profile"}
        onPress={() => act(save)}
      />
      {setup && (
        <Btn
          kind="secondary"
          label="Back to sign in"
          onPress={() => act(a.logout)}
        />
      )}
    </Screen>
  );
}
