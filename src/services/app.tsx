import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";
import * as Linking from "expo-linking";
import NetInfo from "@react-native-community/netinfo";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { create } from "zustand";
import { z } from "zod";
import { repository, deviceOwner, cachedCatalog, initializeDatabase } from "./local";
import { client, cloud, transport } from "./cloud";
import { storage } from "./storage";
import { sync } from "./sync";
import { parseCallback } from "./auth-link";
import { message, defaults } from "../domain/model";
type Identity = { owner: string; email: string };
const identity = z.object({ owner: z.string().uuid(), email: z.string() });
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
export const useUI = create<{ notice: string; notify: (s: string) => void }>(
  (set) => ({ notice: "", notify: (notice) => set({ notice }) }),
);
const redirect = () => Linking.createURL("auth-callback");
export const authRedirect = (recovery = false) =>
  redirect() + (recovery ? "?flow=recovery" : "");
function useController() {
  const [user, setUser] = useState<Identity | null>(null),
    [ready, setReady] = useState(false),
    [bootError, setBootError] = useState(""),
    [boot, setBoot] = useState(0);
  const [recovery, setRecovery] = useState(false),
    [revision, update] = useState(0),
    [online, setOnline] = useState(true),
    [busy, setBusy] = useState(false),
    [cloudError, setCloudError] = useState("");
  const notify = useUI((s) => s.notify);
  const activeOwner = useRef<string | null>(null);
  const change = useCallback((u: Identity | null) => {
    activeOwner.current = u?.owner ?? null;
    setUser(u);
    setCloudError("");
  }, []);
  useEffect(() => {
    let live = true,
      sub: (() => void) | undefined;
    const seen = new Set<string>();
    async function link(url: string) {
      const input = parseCallback(url, redirect());
      if (!input || seen.has(input.code)) return;
      seen.add(input.code);
      if (input.recovery) await storage.setItem("recovery", "1");
      const { error } = await cloud().auth.exchangeCodeForSession(input.code);
      if (error) {
        if (input.recovery) await storage.removeItem("recovery");
        throw error;
      }
      if (live && input.recovery) setRecovery(true);
    }
    async function init() {
      await initializeDatabase();
      const saved = await storage.getItem("identity");
      const cached = saved ? identity.parse(JSON.parse(saved)) : null;
      if (!live) return;
      if (cached?.owner === deviceOwner) {
        change(cached);
      } else if (client) {
        const { data, error } = await client.auth.getSession();
        if (!live) return;
        if (error && !/fetch|network/i.test(error.message)) throw error;
        change(
          data.session
            ? {
                owner: data.session.user.id,
                email: data.session.user.email ?? "",
              }
            : error
              ? cached
              : null,
        );
      }
      if (!live) return;
      const subscription = client?.auth.onAuthStateChange((event, session) => {
        if (!live) return;
        if (event === "PASSWORD_RECOVERY") {
          setRecovery(true);
          void storage
            .setItem("recovery", "1")
            .catch((e) => notify(message(e)));
        }
        if (session) {
          const next = {
            owner: session.user.id,
            email: session.user.email ?? "",
          };
          change(next);
          void storage
            .setItem("identity", JSON.stringify(next))
            .catch((e) => notify(message(e)));
        } else if (event === "SIGNED_OUT") {
          change(null);
          void storage.removeItem("identity").catch((e) => notify(message(e)));
        }
      });
      sub = () => subscription?.data.subscription.unsubscribe();
      const initial = await Linking.getInitialURL();
      if (initial) await link(initial).catch((e) => notify(message(e)));
      const pendingRecovery = await storage.getItem("recovery");
      if (live) {
        setRecovery(pendingRecovery === "1");
        setReady(true);
      }
    }
    init().catch((e) => {
      if (live) setBootError(message(e));
    });
    const links = Linking.addEventListener(
      "url",
      ({ url }) => void link(url).catch((e) => notify(message(e))),
    );
    return () => {
      live = false;
      sub?.();
      links.remove();
    };
  }, [change, notify, boot]);
  const changed = useCallback(() => update((n) => n + 1), []);
  const owner=user?.owner;
  const repo=useMemo(()=>owner?repository(owner,changed):null,[owner,changed]);
  const refresh = useCallback(async () => {
    if (
      !repo ||
      repo.localOnly ||
      !client ||
      !online ||
      activeOwner.current !== repo.owner
    )
      return;
    setBusy(true);
    try {
      await sync(
        repo,
        transport(repo.owner),
        Date.now,
        () => activeOwner.current === repo.owner,
      );
      if (activeOwner.current === repo.owner) {
        if (!repo.draft("cloud-bootstrap", z.boolean()))
          repo.transaction(() => repo.putDraft("cloud-bootstrap", true));
        setCloudError("");
      }
    } catch {
      if (activeOwner.current === repo.owner)
        setCloudError("Cloud unavailable. Changes are saved on this device.");
    } finally {
      if (activeOwner.current === repo.owner) setBusy(false);
    }
  }, [repo, online]);
  useEffect(() => {
    const off = NetInfo.addEventListener((s) =>
      setOnline(s.isConnected !== false && s.isInternetReachable !== false),
    );
    return off;
  }, []);
  useEffect(() => {
    // Start background synchronization after commit and cancel if the account changes.
    const initial = setTimeout(() => void refresh(), 0);
    const timer = setInterval(() => void refresh(), 20000);
    const listener = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        client?.auth.startAutoRefresh();
        void refresh();
      } else client?.auth.stopAutoRefresh();
    });
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
      listener.remove();
    };
  }, [refresh]);
  const {queue}=useMemo(()=>({queue:repo?.queue()??[],revision}),[repo,revision]);
  const queueSize = queue.length;
  useEffect(() => {
    if (!queueSize) return;
    const t = setTimeout(() => void refresh(), 450);
    return () => clearTimeout(t);
  }, [queueSize, refresh]);
  const data = useMemo(
    () => ({
      revision,
      profile: repo?.list("profile")[0] ?? null,
      plans: repo?.list("plan") ?? [],
      sessions: (repo?.list("session") ?? []).sort((a, b) =>
        (b.end ?? "").localeCompare(a.end ?? ""),
      ),
      weights: (repo?.list("measurement") ?? []).sort((a, b) =>
        a.at.localeCompare(b.at),
      ),
      custom: repo?.list("exercise") ?? [],
      favorites:
        repo
          ?.list("favorite")
          .filter((f) => f.enabled)
          .map((x) => x.id) ?? [],
      active: repo?.active() ?? null,
    }),
    [repo, revision],
  );
  const library = useQuery({
    queryKey: ["exercise-catalog"],
    queryFn: cachedCatalog,
    staleTime: Infinity,
    enabled: !!repo,
  });
  const exercises = useMemo(
    () => [...(library.data ?? []), ...data.custom],
    [library.data, data.custom],
  );
  async function local() {
    const u = { owner: deviceOwner, email: "" };
    await storage.setItem("identity", JSON.stringify(u));
    change(u);
  }
  async function logout() {
    if (!repo?.localOnly && client) {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) {
        if (online && !/network|fetch|connection/i.test(error.message))
          throw error;
        client.auth.stopAutoRefresh();
        for (const key of [
          "bubble-auth",
          "bubble-auth-code-verifier",
          "bubble-auth-user",
        ])
          await storage.removeItem(key);
      }
    }
    await storage.removeItem("identity");
    await storage.removeItem("recovery");
    setRecovery(false);
    change(null);
  }
  async function forgetDeletedAccount() {
    try {
      if (client && !repo?.localOnly)
        await client.auth.signOut({ scope: "local" });
    } finally {
      for (const key of [
        "bubble-auth",
        "bubble-auth-code-verifier",
        "bubble-auth-user",
        "identity",
        "recovery",
      ])
        await storage.removeItem(key);
      setRecovery(false);
      change(null);
    }
  }
  const needsRestore =
    !!repo &&
    !repo.localOnly &&
    !data.profile &&
    !repo.draft("cloud-bootstrap", z.boolean());
  return {
    ...data,
    exercises,
    library,
    repo,
    user,
    ready,
    needsRestore,
    forgetDeletedAccount,
    bootError,
    retryBoot: () => {
      setBootError("");
      setBoot((n) => n + 1);
    },
    online,
    busy,
    cloudError,
    revision,
    queue,
    refresh,
    local,
    logout,
    recovery,
    clearRecovery: async () => {
      await storage.removeItem("recovery");
      setRecovery(false);
    },
    settings: data.profile ?? defaults,
    notify,
  };
}
const Context = createContext<ReturnType<typeof useController> | null>(null);
function Controller({ children }: React.PropsWithChildren) {
  const app = useController();
  return <Context.Provider value={app}>{children}</Context.Provider>;
}
export function Provider({ children }: React.PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>
      <Controller>{children}</Controller>
    </QueryClientProvider>
  );
}
export function useApp() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("Missing application provider.");
  return ctx;
}
export function useAction() {
  const { notify } = useApp();
  return (fn: () => unknown) => {
    try {
      Promise.resolve(fn()).catch((e) => notify(message(e)));
    } catch (e) {
      notify(message(e));
    }
  };
}
