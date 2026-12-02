import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import {
  Award,
  Clock3,
  Dumbbell,
  Layers,
  ListChecks,
  Repeat,
} from "lucide-react-native";
import { useApp, useAction } from "../src/services/app";
import {
  clock,
  elapsed,
  quantity,
  records,
  totals,
} from "../src/domain/metrics";
import { useTheme } from "../src/theme";
import { shortDate, useWorkoutActions } from "../src/features/workoutActions";
import {
  Btn,
  Card,
  Confirm,
  Empty,
  Heading,
  Row,
  Screen,
  Stat,
  T,
} from "../src/components/ui";
export default function Summary() {
  const a = useApp(),
    theme = useTheme(),
    act = useAction(),
    { again } = useWorkoutActions(),
    { id } = useLocalSearchParams<{ id: string }>(),
    [del, setDel] = useState(false);
  const s = a.sessions.find((x) => x.id === id);
  if (!s)
    return (
      <Screen back title="Workout details">
        <Empty
          title="Workout unavailable"
          body="Open your history to choose another session."
        />
      </Screen>
    );
  const m = totals(s),
    unit = a.settings.unit,
    earlier = a.sessions.filter(
      (x) => x.end! < s.end! || (x.end === s.end && x.id < s.id),
    ),
    best = [...records([...earlier, s])].filter(([, v]) => v.session === id),
    prev = s.planId ? earlier.find((x) => x.planId === s.planId) : null;
  return (
    <Screen title={s.name} sub={shortDate(s.end!) + " · Workout complete"} back>
      <Row wrap>
        <Stat icon={Clock3} label="Duration" value={clock(elapsed(s))} />
        <Stat
          icon={Layers}
          label="Weighted volume"
          value={quantity(m.volume, unit)}
        />
      </Row>
      <Row wrap>
        <Stat
          icon={ListChecks}
          label="Sets / reps"
          value={m.sets + " / " + m.reps}
        />
        <Stat
          icon={Dumbbell}
          label="Exercises trained"
          value={String(m.exercises)}
        />
      </Row>
      {prev && (
        <Card>
          <T bold>Compared with {shortDate(prev.end!)}</T>
          <T muted>
            Volume change · {quantity(m.volume - totals(prev).volume, unit)}
          </T>
        </Card>
      )}
      <Heading title="Session records" />
      {best.length ? (
        <Card>
          {best.map(([key, v]) => {
            const [eid, type, load] = key.split("/"),
              name = s.blocks.find((b) => b.exercise.id === eid)?.exercise.name;
            return (
              <Row key={key}>
                <Award size={15} color={theme.accent} />
                <T size={14}>
                  {name} ·{" "}
                  {type === "reps"
                    ? v.value + " reps at " + quantity(Number(load), unit)
                    : quantity(v.value, unit) +
                      (type === "load" ? " top load" : " estimated 1RM")}
                </T>
              </Row>
            );
          })}
        </Card>
      ) : (
        <T muted>No new personal records.</T>
      )}
      <Heading title="Exercise log" />
      {s.blocks.map((b) => (
        <Card key={b.id}>
          <T bold>{b.exercise.name}</T>
          {b.sets
            .filter((x) => x.done)
            .map((x, i) => (
              <T key={x.id} size={14}>
                Set {i + 1} ·{" "}
                {b.exercise.load !== "bodyweight"
                  ? quantity(x.kg ?? 0, unit) + " × "
                  : ""}
                {x.reps} reps · {x.kind}
              </T>
            ))}
          {!b.sets.some((x) => x.done) && <T muted>No completed sets</T>}
          {!!b.notes && <T muted>{b.notes}</T>}
        </Card>
      ))}
      {!!s.notes && (
        <Card>
          <T bold>Workout notes</T>
          <T>{s.notes}</T>
        </Card>
      )}
      <Btn
        icon={Repeat}
        label={a.active ? "Resume active workout" : "Repeat workout"}
        onPress={() => again(s)}
      />
      <Btn
        kind="secondary"
        label="Edit workout"
        onPress={() =>
          router.push({ pathname: "/workout-session", params: { history: id } })
        }
      />
      <Btn kind="danger" label="Delete workout" onPress={() => setDel(true)} />
      {del && (
        <Confirm
          title="Delete this workout?"
          detail="This removes the session and recalculates your records and progress."
          accept="Delete workout"
          onClose={() => setDel(false)}
          onAccept={() =>
            act(() => {
              a.repo!.transaction(() => {
                a.repo!.write("session", id, null);
                a.repo!.discardHistory(id);
              });
              router.replace("/history");
            })
          }
        />
      )}
    </Screen>
  );
}
