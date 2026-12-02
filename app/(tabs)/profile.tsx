import { useState } from "react";
import { router } from "expo-router";
import { Cloud, History, Settings2, UserRound } from "lucide-react-native";
import { useApp, useAction } from "../../src/services/app";
import { cloud } from "../../src/services/cloud";
import {
  Btn,
  Card,
  Choice,
  Confirm,
  Field,
  Heading,
  LinkRow,
  NumberField,
  Screen,
  T,
} from "../../src/components/ui";
import type { Profile } from "../../src/domain/model";
export default function ProfileTab() {
  const a = useApp(),
    act = useAction(),
    p = a.settings,
    repo = a.repo!;
  const [confirm, setConfirm] = useState<"logout" | "delete" | null>(null),
    [password, setPassword] = useState(""),
    [deleting, setDeleting] = useState(false),
    [rest, setRest] = useState<number | null>(p.rest),
    [working, setWorking] = useState(false);
  function setting<K extends keyof Profile>(k: K, v: Profile[K]) {
    act(() => repo.save("profile", repo.owner, { ...p, [k]: v }));
  }
  async function remove() {
    setWorking(true);
    try {
      if (!repo.localOnly) {
        const auth = cloud().auth;
        const { data, error } = await auth.signInWithPassword({
          email: a.user!.email,
          password,
        });
        if (error) throw error;
        if (data.user.id !== repo.owner)
          throw new Error("Account identity changed.");
        const deletion = await cloud().rpc("delete_my_account");
        if (deletion.error)
          throw new Error(
            "Account deletion is unavailable. Check the server migration and your connection.",
          );
      }
      repo.erase();
      await a.forgetDeletedAccount();
    } finally {
      setWorking(false);
      setPassword("");
    }
  }
  const pending = a.queue.length;
  return (
    <Screen title="Profile">
      <LinkRow
        icon={UserRound}
        title={p.name}
        sub={a.user?.email || "Device-only training log"}
        onPress={() => router.push("/profile-edit")}
      />
      <Heading title="Fitness profile" />
      <LinkRow
        icon={Settings2}
        title={p.goal}
        sub={p.experience + " · " + p.weekly + " workouts per week"}
        onPress={() => router.push("/profile-edit")}
      />
      <Heading title="Preferences" />
      <Card>
        <Choice
          label="Weight unit"
          values={["kg", "lb"] as const}
          value={p.unit}
          onChange={(v) => setting("unit", v)}
        />
        <Choice
          label="Appearance"
          values={["dark", "light", "system"] as const}
          value={p.theme}
          onChange={(v) => setting("theme", v)}
        />
        <NumberField
          label="Default rest (seconds)"
          value={rest}
          onValue={setRest}
        />
        {rest !== p.rest && (
          <Btn
            label="Save rest timer"
            onPress={() =>
              act(() => {
                if (rest === null || rest > 1800)
                  throw new Error("Set a rest time from 0 to 1800 seconds.");
                repo.save("profile", repo.owner, { ...p, rest });
              })
            }
          />
        )}
      </Card>
      <Heading title="Training data" />
      <LinkRow
        icon={History}
        title="Workout history"
        onPress={() => router.push("/history")}
      />
      <LinkRow
        icon={Cloud}
        title={
          repo.localOnly
            ? "Device storage"
            : a.busy
              ? "Syncing"
              : pending
                ? pending + " pending changes"
                : "Cloud sync"
        }
        sub={
          repo.localOnly
            ? "Saved on this device"
            : a.cloudError || "View status and retry changes"
        }
        onPress={() => router.push("/sync")}
      />
      <Heading title="Account" />
      <Btn
        kind="secondary"
        label={repo.localOnly ? "Leave device log" : "Sign out"}
        onPress={() => setConfirm("logout")}
      />
      <Btn
        kind="danger"
        label={repo.localOnly ? "Erase device log" : "Delete account"}
        disabled={working}
        onPress={() => setDeleting(!deleting)}
      />
      {deleting && (
        <Card>
          <T>
            {repo.localOnly
              ? "Permanently erase the workouts and profile saved in this device log."
              : "Permanently delete your cloud account and its training data. Enter your password to continue."}
          </T>
          {!repo.localOnly && (
            <Field
              label="Current password"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
          )}
          <Btn
            kind="danger"
            disabled={working || (!repo.localOnly && !password)}
            label="Continue to deletion"
            onPress={() => setConfirm("delete")}
          />
        </Card>
      )}
      {confirm && (
        <Confirm
          title={
            confirm === "delete"
              ? "Permanently erase your data?"
              : "Leave this training log?"
          }
          detail={
            confirm === "delete"
              ? "This action cannot be undone."
              : (pending
                  ? pending + " pending changes remain on this device. "
                  : "") +
                "Your saved log stays isolated and will reopen when you return to this account."
          }
          accept={confirm === "delete" ? "Permanently delete" : "Leave log"}
          onClose={() => setConfirm(null)}
          onAccept={() => act(confirm === "delete" ? remove : a.logout)}
        />
      )}
    </Screen>
  );
}
