import { useLocalSearchParams } from "expo-router";
import { SessionEditor } from "../src/features/SessionEditor";
export default function WorkoutSession() {
  const p = useLocalSearchParams<{ history?: string }>();
  return <SessionEditor historyId={p.history} />;
}
