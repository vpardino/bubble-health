import { useEffect, useState } from "react";
import { AppState, View } from "react-native";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import { router } from "expo-router";
import { randomUUID } from "expo-crypto";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Pause,
  Play,
  Flag,
  Minus,
  MoreHorizontal,
  Plus,
  Square,
  Trash2,
} from "lucide-react-native";
import { useApp, useAction } from "../services/app";
import {
  type Session,
  type Block,
  type WorkSet,
  setTypes,
  sessionSchema,
} from "../domain/model";
import {
  clock,
  displayLoad,
  elapsed,
  quantity,
  restSeconds,
  rounded,
  toKg,
  totals,
} from "../domain/metrics";
import { makeSet, move, toggle, pauseTimer } from "../domain/workout";
import {
  Btn,
  Card,
  Choice,
  Confirm,
  Empty,
  Field,
  Heading,
  IconBtn,
  NumberField,
  Row,
  Screen,
  T,
} from "../components/ui";
import { useTheme } from "../theme";
export function SessionEditor({ historyId }: { historyId?: string }) {
  const a = useApp(),
    act = useAction(),
    repo = a.repo!,
    c = useTheme(),
    unit = a.settings.unit;
  const [index, setIndex] = useState(0),
    [extra, setExtra] = useState(""),
    [tools, setTools] = useState(false),
    [confirm, setConfirm] = useState<"cancel" | "exercise" | "set" | null>(
      null,
    ),
    [removeId, setRemoveId] = useState("");
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (historyId) return;
    const tick = () => setNow(Date.now()),
      t = setInterval(tick, 1000),
      listen = AppState.addEventListener("change", tick);
    return () => {
      clearInterval(t);
      listen.remove();
    };
  }, [historyId]);
  const key = "history:" + historyId;
  const s = historyId
    ? (repo.draft(key, sessionSchema) ??
      a.sessions.find((x) => x.id === historyId))
    : a.active;
  if (!s)
    return (
      <Screen back focus title="Workout">
        <Empty
          title="No session open"
          body="Start a routine or an open workout to log sets."
        />
        <Btn label="Go to Workout" onPress={() => router.replace("/workout")} />
      </Screen>
    );
  const session: Session = s,
    idx = Math.min(index, Math.max(0, s.blocks.length - 1)),
    b = s.blocks[idx],
    stats = totals(s),
    left = restSeconds(s.restEnd, now);
  function edit(fn: (draft: Session) => void) {
    act(() => {
      if (historyId) {
        repo.editHistory(historyId, fn);
      } else repo.editActive(session.id, fn);
    });
  }
  function block(fn: (bl: Block) => void) {
    edit((v) => {
      const target = v.blocks.find((x) => x.id === b.id);
      if (target) fn(target);
    });
  }
  function patch(id: string, update: Partial<WorkSet>) {
    block((bl) => {
      const set = bl.sets.find((x) => x.id === id);
      if (set) Object.assign(set, update);
    });
  }
  function finish() {
    if (historyId) {
      const saved = repo.saveHistory(historyId, repo.historyDiverged(historyId));
      router.replace({pathname:"/summary",params:{id:saved}});
    } else {
      const done = repo.finish(session.id);
      router.replace({ pathname: "/summary", params: { id: done.id } });
    }
  }
  return (
    <Screen
      back
      focus
      title={s.name}
      sub={historyId ? "Edit completed workout" : "Active workout"}
    >
      <Card>
        <Row style={{ justifyContent: "space-between" }}>
          <View>
            <T muted size={13}>
              {s.pausedAt === null ? "Elapsed time" : "Timer paused"}
            </T>
            <T size={34} bold>
              {clock(elapsed(s, now))}
            </T>
          </View>
          {historyId ? (
            <Clock3 size={28} color={c.accent} />
          ) : (
            <IconBtn
              selected={s.pausedAt !== null}
              label={
                s.pausedAt === null
                  ? "Pause elapsed timer"
                  : "Resume elapsed timer"
              }
              icon={s.pausedAt === null ? Pause : Play}
              onPress={() => edit((v) => pauseTimer(v))}
            />
          )}
        </Row>
        <Row wrap style={{ justifyContent: "space-between" }}>
          <T size={14}>
            {stats.exercises}/{s.blocks.length} exercises
          </T>
          <T size={14}>{stats.sets} sets</T>
          <T size={14} accent>
            {quantity(stats.volume, unit)}
          </T>
        </Row>
      </Card>
      {!historyId && left > 0 && (
        <Animated.View
          entering={FadeIn.duration(160).reduceMotion(ReduceMotion.System)}
        >
          <Card style={{ backgroundColor: c.tint }}>
            <Row wrap>
              <Clock3 color={c.accent} size={20} />
              <T size={21} bold>
                Rest {clock(left).slice(3)}
              </T>
              <IconBtn
                label="Subtract ten seconds"
                icon={Minus}
                onPress={() =>
                  edit((v) => {
                    v.restEnd = Math.max(
                      Date.now(),
                      (v.restEnd ?? Date.now()) - 10000,
                    );
                  })
                }
              />
              <IconBtn
                label="Add ten seconds"
                icon={Plus}
                onPress={() =>
                  edit((v) => {
                    v.restEnd = Math.max(Date.now(), v.restEnd ?? 0) + 10000;
                  })
                }
              />
              <Btn
                label="Skip"
                kind="secondary"
                onPress={() =>
                  edit((v) => {
                    v.restEnd = null;
                  })
                }
              />
            </Row>
          </Card>
        </Animated.View>
      )}
      {b ? (
        <>
          <Row style={{ justifyContent: "space-between" }}>
            <IconBtn
              label="Previous exercise"
              icon={ChevronLeft}
              disabled={idx === 0}
              onPress={() => setIndex(idx - 1)}
            />
            <T size={14} muted>
              Exercise {idx + 1} of {s.blocks.length}
            </T>
            <IconBtn
              label="Next exercise"
              icon={ChevronRight}
              disabled={idx + 1 === s.blocks.length}
              onPress={() => setIndex(idx + 1)}
            />
          </Row>
          <Card>
            <Row>
              <View style={{ flex: 1 }}>
                <T bold size={21}>
                  {b.exercise.name}
                </T>
                <T size={13} muted>
                  {b.exercise.muscle} · {b.exercise.equipment}
                </T>
              </View>
              <IconBtn
                label="Exercise options"
                icon={MoreHorizontal}
                onPress={() => setTools(!tools)}
              />
            </Row>
            {tools && (
              <>
                <Row wrap>
                  <IconBtn
                    label="Move exercise earlier"
                    icon={ArrowUp}
                    disabled={!idx}
                    onPress={() => {
                      edit((v) => move(v.blocks, idx, -1));
                      setIndex(idx - 1);
                    }}
                  />
                  <IconBtn
                    label="Move exercise later"
                    icon={ArrowDown}
                    disabled={idx === s.blocks.length - 1}
                    onPress={() => {
                      edit((v) => move(v.blocks, idx, 1));
                      setIndex(idx + 1);
                    }}
                  />
                  <Btn
                    kind="danger"
                    label="Remove exercise"
                    onPress={() => setConfirm("exercise")}
                  />
                </Row>
                <T muted size={14}>
                  {b.exercise.instructions}
                </T>
              </>
            )}
            {b.sets.map((set, i) => (
              <View
                key={set.id}
                style={{
                  gap: 6,
                  paddingTop: 10,
                  borderTopWidth: 1,
                  borderColor: c.line,
                }}
              >
                <Row style={{ justifyContent: "space-between" }}>
                  <T bold size={14}>
                    Set {i + 1} · {set.kind}
                  </T>
                  <IconBtn
                    label={"Options for set " + (i + 1)}
                    icon={MoreHorizontal}
                    onPress={() => setExtra(extra === set.id ? "" : set.id)}
                  />
                </Row>
                {b.previous[i] && (
                  <T muted size={13}>
                    Previous ·{" "}
                    {b.exercise.load !== "bodyweight"
                      ? quantity(b.previous[i].kg ?? 0, unit) + " × "
                      : ""}
                    {b.previous[i].reps} reps
                  </T>
                )}
                <Row style={{ alignItems: "flex-end" }}>
                  {b.exercise.load !== "bodyweight" && (
                    <View style={{ flex: 1 }}>
                      <NumberField
                        decimal
                        label={
                          (b.exercise.load === "assisted" ? "Assist" : "Load") +
                          " (" +
                          unit +
                          ")"
                        }
                        value={
                          set.kg === null
                            ? null
                            : rounded(displayLoad(set.kg, unit))
                        }
                        onValue={(v) =>
                          patch(set.id, {
                            kg: v === null ? null : toKg(v, unit),
                          })
                        }
                      />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <NumberField
                      label="Reps"
                      value={set.reps}
                      onValue={(v) => patch(set.id, { reps: v })}
                    />
                  </View>
                  <IconBtn
                    selected={set.done}
                    label={
                      (set.done ? "Uncheck" : "Complete") + " set " + (i + 1)
                    }
                    icon={set.done ? Check : Square}
                    onPress={() => edit((v) => toggle(v, b.id, set.id))}
                  />
                </Row>
                {extra === set.id && (
                  <>
                    <Choice
                      label="Set type"
                      values={setTypes}
                      value={set.kind}
                      onChange={(kind) => patch(set.id, { kind })}
                    />
                    <Row wrap>
                      <IconBtn
                        icon={ArrowUp}
                        label="Move set earlier"
                        disabled={!i}
                        onPress={() => block((bl) => move(bl.sets, i, -1))}
                      />
                      <IconBtn
                        icon={ArrowDown}
                        label="Move set later"
                        disabled={i === b.sets.length - 1}
                        onPress={() => block((bl) => move(bl.sets, i, 1))}
                      />
                      <IconBtn
                        icon={Trash2}
                        label="Delete set"
                        onPress={() => {
                          setRemoveId(set.id);
                          setConfirm("set");
                        }}
                      />
                    </Row>
                  </>
                )}
              </View>
            ))}
            <Btn
              icon={Plus}
              kind="secondary"
              label="Add set"
              onPress={() =>
                block((bl) => {
                  const last = bl.sets[bl.sets.length - 1];
                  bl.sets.push(
                    makeSet(randomUUID, last?.kg ?? null, last?.reps ?? null),
                  );
                })
              }
            />
            <Field
              label="Exercise notes"
              value={b.notes}
              multiline
              maxLength={3000}
              onChangeText={(notes) =>
                block((bl) => {
                  bl.notes = notes;
                })
              }
            />
          </Card>
        </>
      ) : (
        <Empty
          title="Choose your first exercise"
          body="Add a lift from your library to start logging sets."
        />
      )}
      <Btn
        kind="secondary"
        icon={Plus}
        label="Add exercise"
        onPress={() =>
          act(() => {
            if (historyId) repo.editHistory(historyId, () => {});
            router.push({
              pathname: "/exercises",
              params: historyId
                ? { history: historyId }
                : { session: session.id },
            });
          })
        }
      />
      <Heading title="Session notes" />
      <Field
        label="Training notes"
        placeholder="How did this workout feel?"
        multiline
        value={s.notes}
        maxLength={3000}
        onChangeText={(v) =>
          edit((d) => {
            d.notes = v;
          })
        }
      />
      <Btn
        icon={Flag}
        label={historyId ? (repo.historyDiverged(historyId) ? "Keep both workouts" : "Save workout changes") : "Finish workout"}
        onPress={() => act(finish)}
      />
      <Btn
        kind="danger"
        label={historyId ? "Discard edits" : "Cancel workout"}
        onPress={() => setConfirm("cancel")}
      />
      {confirm && (
        <Confirm
          title={
            confirm === "cancel"
              ? historyId
                ? "Discard your edits?"
                : "Cancel this workout?"
              : confirm === "set"
                ? "Remove this set?"
                : "Remove this exercise?"
          }
          detail={
            confirm === "cancel"
              ? "The current draft will be removed from this device."
              : "The selected entry will be removed from this workout."
          }
          accept="Confirm"
          onClose={() => setConfirm(null)}
          onAccept={() => {
            if (confirm === "set")
              block((bl) => {
                bl.sets = bl.sets.filter((x) => x.id !== removeId);
              });
            else if (confirm === "exercise")
              edit((v) => {
                v.blocks = v.blocks.filter((x) => x.id !== b.id);
              });
            else
              act(() => {
                repo.transaction(() =>
                  historyId ? repo.discardHistory(historyId) : repo.clearDraft("active"),
                );
                if (router.canGoBack()) router.back();
                else router.replace("/workout");
              });
          }}
        />
      )}
    </Screen>
  );
}
