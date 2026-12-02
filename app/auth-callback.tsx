import { Redirect } from "expo-router";
import { useApp } from "../src/services/app";
export default function Callback() {
  const a = useApp();
  return (
    <Redirect
      href={
        a.recovery || !a.user ? "/sign-in" : !a.profile ? "/onboarding" : "/"
      }
    />
  );
}
