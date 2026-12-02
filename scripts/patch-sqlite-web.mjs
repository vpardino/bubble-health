import { readFileSync, writeFileSync } from "node:fs";

// SDK 54's SQLite worker writes a 32-bit length through a Uint8Array,
// truncating response lengths above 255. Keep this scoped to the known bug.
const file = new URL("../node_modules/expo-sqlite/web/WorkerChannel.ts", import.meta.url);
const before = "resultArray.set(new Uint32Array([length]), 0);";
const after = "new Uint32Array(resultBuffer, 0, 1)[0] = length;";
const source = readFileSync(file, "utf8");
if (source.includes(before)) {
  writeFileSync(file, source.replace(before, after));
  console.log("Applied Expo SQLite web response-length fix.");
} else if (!source.includes(after)) {
  throw new Error("Expo SQLite worker changed; review the web response-length patch before continuing.");
}
