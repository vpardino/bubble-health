import "react-native-url-polyfill/auto";
import { createClient, processLock } from "@supabase/supabase-js";
import { z } from "zod";
import { storage } from "./storage";
import type {Database} from "./database.types";
import { checkedRow } from "../repositories/database";
import { SyncFailure, type Transport } from "./sync";
const url = process.env.EXPO_PUBLIC_SUPABASE_URL,
  key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const environment = z
  .object({ url: z.string().url(), key: z.string().min(16) })
  .safeParse({ url, key });
export const client = environment.success
  ? createClient<Database>(environment.data.url, environment.data.key, {
      auth: {
        storage,
        storageKey: "bubble-auth",
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        flowType: "pkce",
        lock: processLock,
      },
    })
  : null;
export function cloud() {
  if (!client)
    throw new Error(
      "Cloud accounts need a configured Supabase URL and public key. You can train on this device.",
    );
  return client;
}
export function transport(owner: string): Transport {
  return {
    async push(op, expected) {
      const response = await cloud().rpc("apply_change", {
        p_owner: owner,
        p_op: op.op,
        p_kind: op.kind,
        p_id: op.id,
        p_expected: expected,
        p_body: op.body === null ? null : JSON.parse(op.body),
      });
      if (response.error)
        throw new SyncFailure(
          "Cloud write failed (" + response.error.code + ").",
          response.status >= 400 &&
            response.status < 500 &&
            response.status !== 429 &&
            response.status !== 408,
        );
      const reply = z
        .object({ conflict: z.boolean(), row: z.unknown() })
        .parse(response.data);
      return { conflict: reply.conflict, row: checkedRow(reply.row) };
    },
    async pull(after) {
      let q = cloud()
        .from("training_records")
        .select("change_no,kind,id,body,version")
        .eq("owner", owner)
        .order("change_no")
        .limit(200);
      if (after) q = q.gt("change_no", Number(after));
      const { data, error } = await q;
      if (error) throw new Error("Unable to refresh cloud records.");
      return {
        rows: data.map(checkedRow),
        checkpoint: data.length ? String(data[data.length - 1].change_no) : undefined,
        next: data.length === 200 ? String(data[data.length - 1].change_no) : null,
      };
    },
  };
}
