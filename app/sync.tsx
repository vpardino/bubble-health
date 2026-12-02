import { useState } from "react";
import { useApp, useAction } from "../src/services/app";
import { Screen, Card, Btn, T, Confirm } from "../src/components/ui";
import type { Outbox } from "../src/repositories/database";
export default function SyncScreen() {
  const a = useApp(),
    act = useAction(),
    repo = a.repo!;
  const [decision, setDecision] = useState<{
    op: Outbox;
    keep: boolean;
  } | null>(null);
  return (
    <Screen back title="Storage & sync">
      <Card>
        <T bold>
          {repo.localOnly
            ? "Device-only log"
            : !a.online
              ? "Offline"
              : a.busy
                ? "Syncing changes"
                : a.queue.length
                  ? "Changes pending"
                  : a.cloudError
                    ? "Refresh needed"
                    : "Up to date"}
        </T>
        <T muted>
          {repo.localOnly
            ? "Your training data is stored locally. This log is separate from cloud accounts."
            : a.cloudError || a.queue.length + " changes waiting for upload."}
        </T>
      </Card>
      {!repo.localOnly && (
        <Btn
          disabled={a.busy || !a.online}
          label="Retry sync"
          onPress={() =>
            act(async () => {
              repo.retry();
              await a.refresh();
            })
          }
        />
      )}
      {a.queue
        .filter((op) => op.problem)
        .map((op) => (
          <Card key={op.op}>
            <T bold>
              {op.kind} · {op.problem}
            </T>
            {op.remote && (
              <>
                <T muted>Review both versions before choosing which to keep.</T>
                <T size={13}>
                  Device ·{" "}
                  {JSON.stringify(
                    repo
                      .list(op.kind)
                      .find((x) =>
                        "id" in x ? x.id === op.id : op.kind === "profile",
                      ) ?? null,
                    null,
                    2,
                  )}
                </T>
                <T size={13}>
                  Cloud · {JSON.stringify(JSON.parse(op.remote).body, null, 2)}
                </T>
                <Btn
                  label="Keep my version"
                  onPress={() => setDecision({ op, keep: true })}
                />
                <Btn
                  kind="secondary"
                  label="Use cloud version"
                  onPress={() => setDecision({ op, keep: false })}
                />
              </>
            )}
          </Card>
        ))}
      {decision && (
        <Confirm
          title="Resolve these changes?"
          detail={
            decision.keep
              ? "The device version will be submitted. If the cloud document was deleted, recoverable training records are saved as a new copy."
              : "Pending edits to this record on this device will be discarded."
          }
          accept="Resolve conflict"
          onClose={() => setDecision(null)}
          onAccept={() =>
            act(() => {
              repo.resolve(decision.op, decision.keep);
              void a.refresh();
            })
          }
        />
      )}
    </Screen>
  );
}
