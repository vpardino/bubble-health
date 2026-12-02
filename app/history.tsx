import { useState } from "react";
import { router } from "expo-router";
import { Screen, Choice, Field, LinkRow, Empty, T } from "../src/components/ui";
import { useApp } from "../src/services/app";
import { dayKey, elapsed, totals, quantity } from "../src/domain/metrics";
export default function History() {
  const a = useApp(),
    [name, setName] = useState("All routines"),
    [date, setDate] = useState("");
  const sessions = a.sessions.filter(
    (s) =>
      (name === "All routines" || s.name === name) &&
      dayKey(new Date(s.end!)).startsWith(date.trim()),
  );
  return (
    <Screen title="Workout history" back>
      <Field
        label="Filter by local date"
        placeholder="YYYY, YYYY-MM or YYYY-MM-DD"
        value={date}
        onChangeText={setDate}
      />
      <Choice
        label="Routine"
        values={["All routines", ...new Set(a.sessions.map((s) => s.name))]}
        value={name}
        onChange={setName}
      />
      <T muted size={13}>
        {sessions.length} sessions
      </T>
      {sessions.map((s) => (
        <LinkRow
          key={s.id}
          title={s.name}
          sub={
            dayKey(new Date(s.end!)) +
            " · " +
            Math.ceil(elapsed(s) / 60) +
            " min · " +
            quantity(totals(s).volume, a.settings.unit)
          }
          onPress={() =>
            router.push({ pathname: "/summary", params: { id: s.id } })
          }
        />
      ))}
      {!sessions.length && (
        <Empty
          title="No workouts in this selection"
          body="Finished sessions will appear here. Clear your filters to see more."
        />
      )}
    </Screen>
  );
}
