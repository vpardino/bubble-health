import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { randomUUID } from "expo-crypto";
import { ChevronDown, Star, Plus } from "lucide-react-native";
import { useApp, useAction } from "../src/services/app";
import { baseTarget, blockFrom } from "../src/domain/workout";
import { searchExercises } from "../src/domain/planning";
import {
  exerciseSchema,
  loadTypes,
  sessionSchema,
  type Exercise,
} from "../src/domain/model";
import { draftKey, routineDraft } from "../src/features/routineDraft";
import {
  Screen,
  Field,
  Choice,
  Btn,
  Card,
  T,
  Row,
  IconBtn,
  Empty,
  LinkRow,
} from "../src/components/ui";
export default function Exercises() {
  const a = useApp(),
    act = useAction(),
    repo = a.repo!,
    { plan, session, history } = useLocalSearchParams<{
      plan?: string;
      session?: string;
      history?: string;
    }>();
  const [search, setSearch] = useState(""),
    [muscle, setMuscle] = useState("All"),
    [equipment, setEquipment] = useState("All"),
    [filter, setFilter] = useState(false),
    [fav, setFav] = useState<"All exercises" | "Favorites">("All exercises"),
    [open, setOpen] = useState(""),
    [custom, setCustom] = useState(false);
  const [name, setName] = useState(""),
    [group, setGroup] = useState(""),
    [gear, setGear] = useState(""),
    [how, setHow] = useState(""),
    [load, setLoad] = useState<Exercise["load"]>("weighted");
  const visible = searchExercises(
    a.exercises,
    search,
    muscle,
    equipment,
    fav === "Favorites" ? a.favorites : null,
  );
  function add(e: Exercise) {
    const t = baseTarget(e, a.settings.rest);
    if (plan) {
      repo.transaction(() => {
        const d = repo.draft(draftKey(plan), routineDraft);
        if (!d) throw new Error("Reopen the routine to add exercises.");
        d.items.push(t);
        repo.putDraft(draftKey(plan), d);
      });
    } else if (session) {
      repo.editActive(session, (s) =>
        s.blocks.push(blockFrom(t, a.sessions, randomUUID)),
      );
    } else if (history) {
      repo.transaction(() => {
        const key = "history:" + history,
          s = repo.draft(key, sessionSchema);
        if (!s) throw new Error("History editor unavailable.");
        s.blocks.push(
          blockFrom(
            t,
            a.sessions.filter((x) => x.id !== s.id),
            randomUUID,
          ),
        );
        repo.putDraft(key, s);
      });
    }
    router.back();
  }
  return (
    <Screen back title={custom ? "Custom exercise" : "Exercise library"}>
      {custom ? (
        <>
          <Field label="Exercise name" value={name} onChangeText={setName} />
          <Field label="Primary muscle" value={group} onChangeText={setGroup} />
          <Field label="Equipment" value={gear} onChangeText={setGear} />
          <Choice
            label="Load tracking"
            values={loadTypes}
            value={load}
            onChange={setLoad}
          />
          <Field
            label="Instructions"
            multiline
            value={how}
            onChangeText={setHow}
          />
          <Btn
            label="Save exercise"
            onPress={() =>
              act(() => {
                const e = exerciseSchema.parse({
                  id: randomUUID(),
                  name,
                  muscle: group,
                  equipment: gear,
                  load,
                  instructions: how,
                });
                repo.save("exercise", e.id, e);
                setCustom(false);
                setSearch(e.name);
                setMuscle("All");
                setEquipment("All");
                setFav("All exercises");
                setOpen(e.id);
              })
            }
          />
          <Btn
            label="Cancel"
            kind="secondary"
            onPress={() => setCustom(false)}
          />
        </>
      ) : (
        <>
          <Field
            label="Search exercises"
            placeholder="Find a lift…"
            value={search}
            onChangeText={setSearch}
          />
          <Choice
            value={fav}
            values={["All exercises", "Favorites"] as const}
            onChange={setFav}
          />
          <Btn
            label={
              filter
                ? "Hide filters"
                : "Filters · " + muscle + " / " + equipment
            }
            icon={ChevronDown}
            kind="secondary"
            onPress={() => setFilter(!filter)}
          />
          {filter && (
            <Card>
              <Choice
                label="Muscle"
                values={["All", ...new Set(a.exercises.map((e) => e.muscle))]}
                value={muscle}
                onChange={setMuscle}
              />
              <Choice
                label="Equipment"
                values={[
                  "All",
                  ...new Set(a.exercises.map((e) => e.equipment)),
                ]}
                value={equipment}
                onChange={setEquipment}
              />
            </Card>
          )}
          <Row style={{ justifyContent: "space-between" }}>
            <T bold>{visible.length} exercises</T>
            <IconBtn
              label="Create custom exercise"
              icon={Plus}
              onPress={() => setCustom(true)}
            />
          </Row>
          {a.library.isLoading ? (
            <T>Loading exercise catalog…</T>
          ) : a.library.isError ? (
            <Btn
              label="Retry exercise catalog"
              onPress={() => void a.library.refetch()}
            />
          ) : (
            !visible.length && (
              <Empty
                title="No matching exercises"
                body="Change your filters or add a custom exercise."
              />
            )
          )}
          {visible.map((e) => (
            <View key={e.id} style={{ gap: 5 }}>
              <LinkRow
                title={e.name}
                sub={e.muscle + " · " + e.equipment}
                onPress={() => setOpen(open === e.id ? "" : e.id)}
              />
              {open === e.id && (
                <Card>
                  <T>{e.instructions}</T>
                  <T size={13} muted>
                    Tracking · {e.load}
                  </T>
                  <Btn
                    icon={Star}
                    kind="secondary"
                    label={
                      a.favorites.includes(e.id)
                        ? "Remove favorite"
                        : "Save favorite"
                    }
                    onPress={() =>
                      act(() =>
                        repo.save("favorite", e.id, {
                          id: e.id,
                          enabled: !a.favorites.includes(e.id),
                        }),
                      )
                    }
                  />
                  {(plan || session || history) && (
                    <Btn
                      icon={Plus}
                      label={plan ? "Add to routine" : "Add to workout"}
                      onPress={() => act(() => add(e))}
                    />
                  )}
                </Card>
              )}
            </View>
          ))}
        </>
      )}
    </Screen>
  );
}
