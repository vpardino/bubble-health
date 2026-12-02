import { useState } from "react";
import { View } from "react-native";
import { randomUUID } from "expo-crypto";
import { router } from "expo-router";
import { Activity, Layers, Plus } from "lucide-react-native";
import { useApp, useAction } from "../../src/services/app";
import { useTheme } from "../../src/theme";
import {
  dayKey,
  displayLoad,
  estimate,
  monday,
  quantity,
  rangeStart,
  records,
  toKg,
  totals,
} from "../../src/domain/metrics";
import { ProgressChart, type Point } from "../../src/components/ProgressChart";
import {
  Screen,
  Choice,
  Heading,
  Row,
  Btn,
  NumberField,
  Card,
  T,
  Stat,
  Empty,
  Field,
} from "../../src/components/ui";
const ranges = { "7D": 7, "30D": 30, "90D": 90, "1Y": 365, All: Infinity };
export default function Progress() {
  const a = useApp(),
    act = useAction(),
    c = useTheme(),
    unit = a.settings.unit;
  const [range, setRange] = useState<keyof typeof ranges>("30D"),
    [entry, setEntry] = useState(false),
    [weight, setWeight] = useState<number | null>(null),
    [selected, setSelected] = useState(""),
    [bin, setBin] = useState<"Weekly" | "Monthly">("Weekly"),
    [search, setSearch] = useState(""),
    [choose, setChoose] = useState(false),
    [showRecords, setShowRecords] = useState(false);
  const since = rangeStart(ranges[range]),
    sessions = a.sessions.filter((s) => Date.parse(s.end!) >= since),
    measures = a.weights.filter((w) => Date.parse(w.at) >= since),
    weights = measures.map((w) => ({
      at: w.at,
      value: displayLoad(w.kg, unit),
    }));
  const lifts = Array.from(
    new Map(
      a.sessions.flatMap((s) =>
        s.blocks
          .filter((b) => b.exercise.load === "weighted")
          .map((b) => [b.exercise.id, b.exercise] as const),
      ),
    ).values(),
  );
  const exercise = lifts.find((e) => e.id === selected) ?? lifts[0],
    strength: Point[] = [],
    muscle = new Map<string, number>(),
    bins = new Map<string, { at: string; volume: number; count: number }>();
  for (const s of [...sessions].reverse()) {
    const d = new Date(s.end!),
      bucket =
        bin === "Weekly"
          ? monday(d)
          : new Date(d.getFullYear(), d.getMonth(), 1),
      key = dayKey(bucket),
      v = bins.get(key) ?? { at: bucket.toISOString(), volume: 0, count: 0 };
    v.volume += totals(s).volume;
    v.count++;
    bins.set(key, v);
    const estimates: number[] = [];
    for (const b of s.blocks) {
      const count = b.sets.filter((x) => x.done).length;
      if (count)
        muscle.set(
          b.exercise.muscle,
          (muscle.get(b.exercise.muscle) ?? 0) + count,
        );
      if (b.exercise.id === exercise?.id)
        for (const set of b.sets) {
          const n = estimate(set);
          if (n !== null) estimates.push(n);
        }
    }
    if (estimates.length)
      strength.push({
        at: s.end!,
        value: displayLoad(Math.max(...estimates), unit),
      });
  }
  const grouped = [...bins.values()],
    recs = [...records(sessions)],
    max = Math.max(1, ...muscle.values());
  return (
    <Screen title="Progress">
      <Choice
        values={Object.keys(ranges) as (keyof typeof ranges)[]}
        value={range}
        onChange={setRange}
      />
      <ProgressChart
        title="Body weight"
        unit={unit}
        points={weights}
        empty="Log a weigh-in to start tracking your body weight."
      />
      <Btn
        icon={Plus}
        kind="secondary"
        label={entry ? "Close weight entry" : "Log body weight"}
        onPress={() => setEntry(!entry)}
      />
      {entry && (
        <Card>
          <NumberField
            decimal
            label={"Weight today (" + unit + ")"}
            value={weight}
            onValue={setWeight}
          />
          <Btn
            label="Save weigh-in"
            onPress={() =>
              act(() => {
                if (weight === null || weight <= 0 || toKg(weight, unit) > 650)
                  throw new Error(
                    "Enter a weight greater than zero and up to " +
                      quantity(650, unit) +
                      ".",
                  );
                const id = randomUUID();
                a.repo!.save("measurement", id, {
                  id,
                  kg: toKg(weight, unit),
                  at: new Date().toISOString(),
                });
                setEntry(false);
                setWeight(null);
              })
            }
          />
        </Card>
      )}
      <Heading title="Strength progress" />
      {exercise && (
        <Btn
          kind="secondary"
          label={exercise.name + " · Change exercise"}
          onPress={() => setChoose(!choose)}
        />
      )}
      {choose && (
        <Card>
          <Field
            label="Find trained exercise"
            value={search}
            onChangeText={setSearch}
          />
          {lifts
            .filter((e) => e.name.toLowerCase().includes(search.toLowerCase()))
            .map((e) => (
              <Btn
                key={e.id}
                kind="secondary"
                label={e.name}
                onPress={() => {
                  setSelected(e.id);
                  setChoose(false);
                }}
              />
            ))}
        </Card>
      )}
      <ProgressChart
        title="Estimated one-rep max"
        points={strength}
        unit={unit}
        empty="Complete a weighted working set of 1–10 reps to see an estimate."
      />
      <Row wrap>
        <Stat
          icon={Layers}
          label="Weighted volume"
          value={quantity(
            sessions.reduce((n, s) => n + totals(s).volume, 0),
            unit,
          )}
        />
        <Stat
          icon={Activity}
          label="Workouts"
          value={String(sessions.length)}
        />
      </Row>
      <Choice
        label="Training trends"
        values={["Weekly", "Monthly"] as const}
        value={bin}
        onChange={setBin}
      />
      <ProgressChart
        title={bin + " volume"}
        bars
        unit={unit}
        points={grouped.map((b) => ({
          at: b.at,
          value: displayLoad(b.volume, unit),
        }))}
        empty="Completed workouts will appear in this period."
      />
      <ProgressChart
        title={bin + " frequency"}
        bars
        unit="sessions"
        points={grouped.map((b) => ({ at: b.at, value: b.count }))}
        empty="Finish a workout to see your training frequency."
      />
      <Heading title="Muscle distribution" />
      {muscle.size ? (
        <Card>
          {[...muscle]
            .sort((a, b) => b[1] - a[1])
            .map(([name, n]) => (
              <View key={name} style={{ gap: 6 }}>
                <Row style={{ justifyContent: "space-between" }}>
                  <T>{name}</T>
                  <T muted size={13}>
                    {n} sets
                  </T>
                </Row>
                <View
                  style={{
                    height: 6,
                    backgroundColor: c.line,
                    borderRadius: 4,
                  }}
                >
                  <View
                    style={{
                      height: 6,
                      borderRadius: 4,
                      width: `${(100 * n) / max}%`,
                      backgroundColor: c.accent,
                    }}
                  />
                </View>
              </View>
            ))}
        </Card>
      ) : (
        <Empty
          title="No trained muscle groups yet"
          body="Completed sets are grouped by each exercise’s primary muscle."
        />
      )}
      <Btn
        kind="secondary"
        label={showRecords ? "Hide records" : "Personal records in this period"}
        onPress={() => setShowRecords(!showRecords)}
      />
      {showRecords && (
        <Card>
          {recs.length ? (
            recs.map(([key, v]) => {
              const [id, type, load] = key.split("/"),
                name =
                  a.exercises.find((e) => e.id === id)?.name ??
                  a.sessions
                    .flatMap((s) => s.blocks)
                    .find((b) => b.exercise.id === id)?.exercise.name;
              return (
                <T key={key} size={14}>
                  {name} ·{" "}
                  {type === "reps"
                    ? v.value + " reps at " + quantity(Number(load), unit)
                    : quantity(v.value, unit) +
                      (type === "load" ? " top load" : " estimated 1RM")}
                </T>
              );
            })
          ) : (
            <T muted>No personal records in this period.</T>
          )}
        </Card>
      )}
      <Btn
        kind="secondary"
        label="Workout history"
        onPress={() => router.push("/history")}
      />
    </Screen>
  );
}
