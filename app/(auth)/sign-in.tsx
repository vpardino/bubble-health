import { useState } from "react";
import { View } from "react-native";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight } from "lucide-react-native";
import { useApp, authRedirect } from "../../src/services/app";
import { cloud, client } from "../../src/services/cloud";
import { message } from "../../src/domain/model";
import {
  Screen,
  Btn,
  Field,
  T,
  Choice,
  Card,
  Row,
} from "../../src/components/ui";
import { PlateArt } from "../../src/components/PlateArt";
const modes = ["Sign in", "Register", "Reset"] as const;
export default function SignIn() {
  const a = useApp();
  const [mode, setMode] = useState<(typeof modes)[number]>("Sign in"),
    [status, setStatus] = useState(""),
    [localBusy, setLocalBusy] = useState(false);
  const schema = z.object({
    email: a.recovery
      ? z.string()
      : z.string().trim().email("Enter a valid email."),
    password:
      mode === "Reset" && !a.recovery
        ? z.string()
        : z
            .string()
            .min(
              mode === "Sign in" && !a.recovery ? 1 : 8,
              "Use at least 8 characters.",
            ),
  });
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    clearErrors,
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });
  const submit = handleSubmit(async ({ email, password }) => {
    setStatus("");
    try {
      const auth = cloud().auth;
      if (a.recovery) {
        const { error } = await auth.updateUser({ password });
        if (error) throw error;
        await a.clearRecovery();
        a.notify("Password updated.");
        return;
      }
      if (mode === "Reset") {
        const { error } = await auth.resetPasswordForEmail(email, {
          redirectTo: authRedirect(true),
        });
        if (error) throw error;
        setStatus("Check your email and open the reset link on this device.");
      } else if (mode === "Register") {
        const { error, data } = await auth.signUp({
          email,
          password,
          options: { emailRedirectTo: authRedirect() },
        });
        if (error) throw error;
        if (!data.session)
          setStatus("Check your inbox to verify your email on this device.");
      } else {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (e) {
      setStatus(message(e));
    }
  });
  return (
    <Screen title={a.recovery ? "Choose a new password" : "Your training log"}>
      <Card>
        <Row style={{ justifyContent: "space-between" }}>
          <View style={{ flex: 1, gap: 8 }}>
            <T muted>
              Plan your sessions, log each lift and follow your progress.
            </T>
          </View>
          <PlateArt size={100} />
        </Row>
      </Card>
      {(client || a.recovery) && (
        <>
          {!a.recovery && (
            <Choice
              values={modes}
              value={mode}
              onChange={(m) => {
                setMode(m);
                setStatus("");
                clearErrors();
              }}
            />
          )}
          {!a.recovery && (
            <Controller
              control={control}
              name="email"
              render={({ field }) => (
                <Field
                  label="Email"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  value={field.value}
                  onChangeText={field.onChange}
                />
              )}
            />
          )}
          {(mode !== "Reset" || a.recovery) && (
            <Controller
              control={control}
              name="password"
              render={({ field }) => (
                <Field
                  label="Password"
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete={
                    a.recovery || mode === "Register"
                      ? "new-password"
                      : "current-password"
                  }
                  value={field.value}
                  onChangeText={field.onChange}
                />
              )}
            />
          )}
          {(errors.email || errors.password) && (
            <T>{errors.email?.message ?? errors.password?.message}</T>
          )}
          <Btn
            disabled={isSubmitting}
            label={
              isSubmitting
                ? "Please wait…"
                : a.recovery
                  ? "Update password"
                  : mode === "Reset"
                    ? "Send reset email"
                    : mode
            }
            onPress={() => void submit()}
          />
        </>
      )}
      {!!status && <T>{status}</T>}
      {!a.recovery && (
        <>
          <Btn
            disabled={localBusy}
            kind={client ? "secondary" : "primary"}
            icon={ArrowRight}
            label="Train on this device"
            onPress={async () => {
              setLocalBusy(true);
              try {
                await a.local();
              } catch (e) {
                setStatus(message(e));
              } finally {
                setLocalBusy(false);
              }
            }}
          />
          <T size={13} muted>
            {client
              ? "Your device log stays here. Cloud accounts have a separate training history."
              : "Cloud sign-in is unavailable in this build. Your workouts are saved on this device."}
          </T>
        </>
      )}
    </Screen>
  );
}
