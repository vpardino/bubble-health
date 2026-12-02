import { View } from "react-native";
import { router } from "expo-router";
import { Check, Flame, Layers, Play, CalendarDays } from "lucide-react-native";
import { useApp } from "../../src/services/app";
import { useTheme } from "../../src/theme";
import {
  Screen,
  Card,
  T,
  Row,
  Btn,
  Heading,
  Stat,
  LinkRow,
  Empty,
} from "../../src/components/ui";
import {
  dayKey,
  weekday,
  monday,
  offsetDay,
  streak,
  totals,
  quantity,
  elapsed,
} from "../../src/domain/metrics";
import {
  weekdays,
  shortDate,
  useWorkoutActions,
} from "../../src/features/workoutActions";
import { PlateArt } from "../../src/components/PlateArt";
export default function Home() {
  const a = useApp(),
    c = useTheme(),
    { begin } = useWorkoutActions(),
    now = new Date(),
    week = monday(now),
    weekEnd = offsetDay(week, 7);
  const sessions = a.sessions.filter(
      (s) => new Date(s.end!) >= week && new Date(s.end!) < weekEnd,
    ),
    days = new Set(sessions.map((s) => dayKey(new Date(s.end!)))),
    plans = a.plans.filter((p) => p.days.includes(weekday(now))),
    target = a.settings.weekly,
    unit = a.settings.unit;
  return (
    <Screen
      sub={now.toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
      })}
      title={"Let’s train, " + a.settings.name.split(" ")[0] + "."}
    >
      <Card
        style={{ overflow: "hidden", padding: 18, backgroundColor: c.tint }}
      >
        <Row style={{ justifyContent: "space-between" }}>
          <View style={{ flex: 1, gap: 4 }}>
            <T size={14} bold>
              Weekly workouts
            </T>
            <T size={44} bold accent>
              {sessions.length}
              <T size={25} muted>
                {" "}
                / {target}
              </T>
            </T>
            <T muted size={13}>
              sessions completed
            </T>
          </View>
          <PlateArt size={105} />
        </Row>
        <View style={{ height: 6, backgroundColor: c.plate, borderRadius: 4 }}>
          <View
            style={{
              height: 6,
              width: `${Math.min(100, (sessions.length / target) * 100)}%`,
              borderRadius: 4,
              backgroundColor: c.accent,
            }}
          />
        </View>
        <Row style={{ justifyContent: "space-between", gap: 2 }}>
          {weekdays.map((w, i) => {
            const d = offsetDay(week, i),
              done = days.has(dayKey(d)),
              today = i === weekday(now);
            return (
              <View
                key={w}
                accessibilityLabel={
                  w +
                  (done ? " workout complete" : "") +
                  (today ? ", today" : "")
                }
                style={{ alignItems: "center", gap: 5 }}
              >
                <T muted size={11}>
                  {w}
                </T>
                <View
                  style={{
                    minWidth: 28,
                    minHeight: 28,
                    borderRadius: 14,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: done ? c.accent : c.raised,
                    borderWidth: 1,
                    borderColor: today ? c.accent : c.line,
                  }}
                >
                  {done ? (
                    <Check size={16} color={c.onAccent} />
                  ) : (
                    <T size={13} bold={today}>
                      {d.getDate()}
                    </T>
                  )}
                </View>
              </View>
            );
          })}
        </Row>
      </Card>
      <Heading
        title="Today’s workout"
        action="Plan"
        onPress={() => router.push("/plan")}
      />
      {plans.length ? (
        plans.map((p) => (
          <LinkRow
            key={p.id}
            title={p.name}
            sub={
              p.items.length +
              " exercises · " +
              [...new Set(p.items.map((x) => x.exercise.muscle))]
                .slice(0, 3)
                .join(", ")
            }
            onPress={() =>
              router.push({ pathname: "/routine", params: { id: p.id } })
            }
          />
        ))
      ) : (
        <LinkRow
          icon={CalendarDays}
          title="Open training day"
          sub="Choose a routine or start an open workout."
          onPress={() => router.push("/plan")}
        />
      )}
      <Btn
        icon={Play}
        label={a.active ? "Resume workout" : "Start workout"}
        onPress={() => begin(plans[0] ?? null)}
      />
      <Row wrap>
        <Stat
          icon={Flame}
          label="Daily streak"
          value={streak(a.sessions) + " days"}
        />
        <Stat
          icon={Layers}
          label="Weekly volume"
          value={quantity(
            sessions.reduce((sum, s) => sum + totals(s).volume, 0),
            unit,
          )}
        />
      </Row>
      <Heading
        title="Recent workouts"
        action="History"
        onPress={() => router.push("/history")}
      />
      {a.sessions.length ? (
        a.sessions
          .slice(0, 3)
          .map((s) => (
            <LinkRow
              key={s.id}
              title={s.name}
              sub={
                shortDate(s.end!) + " · " + Math.ceil(elapsed(s) / 60) + " min"
              }
              onPress={() =>
                router.push({ pathname: "/summary", params: { id: s.id } })
              }
            />
          ))
      ) : (
        <Empty
          title="Your first session goes here"
          body="Finish a workout to see your sets, time and volume."
        />
      )}
    </Screen>
  );
}
