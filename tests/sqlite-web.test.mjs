import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

test("installed SQLite worker preserves 32-bit lengths for large Unicode responses", () => {
  const source = readFileSync(new URL("../node_modules/expo-sqlite/web/WorkerChannel.ts", import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  runInNewContext(compiled, {
    exports, TextEncoder, TextDecoder, SharedArrayBuffer, Uint8Array, Uint32Array, Int32Array, Atomics,
    require: (name) => {
      if (name === "./SyncSerializer") return { serialize: JSON.stringify, deserialize: JSON.parse };
      if (name === "./Deferred") return {};
      throw new Error("Unexpected worker dependency: " + name);
    },
  });
  for (const result of [{ body: "x".repeat(300) }, { body: "Latihan 💪 ".repeat(1000) }]) {
    const lockBuffer = new SharedArrayBuffer(4);
    const resultBuffer = new SharedArrayBuffer(1024 * 1024);
    exports.sendWorkerResult({ id: 1, result, error: null, syncTrait: { lockBuffer, resultBuffer } });
    const length = new Uint32Array(resultBuffer, 0, 1)[0];
    const bytes = new TextEncoder().encode(JSON.stringify({ result }));
    assert.equal(length, bytes.length);
    assert.deepEqual(JSON.parse(new TextDecoder().decode(new Uint8Array(resultBuffer, 4, length))), { result });
    assert.equal(Atomics.load(new Int32Array(lockBuffer), 0), 2);
  }
});
