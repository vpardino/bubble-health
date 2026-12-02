import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  CloudOff,
  Dumbbell,
  Play,
  X,
  type LucideIcon,
} from "lucide-react-native";
import { useApp, useUI } from "../services/app";
import { useTheme } from "../theme";
export function T({
  children,
  size = 16,
  muted = false,
  bold = false,
  accent = false,
  style,
}: React.PropsWithChildren<{
  size?: number;
  muted?: boolean;
  bold?: boolean;
  accent?: boolean;
  style?: import("react-native").TextStyle;
}>) {
  const c = useTheme();
  return (
    <Text
      style={[
        {
          fontSize: size,
          color: accent ? c.accent : muted ? c.muted : c.text,
          fontWeight: bold ? "700" : "400",
          letterSpacing: size > 24 ? -1.25 : 0,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export function Row({
  children,
  wrap = false,
  style,
}: React.PropsWithChildren<{ wrap?: boolean; style?: ViewStyle }>) {
  return (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          flexWrap: wrap ? "wrap" : "nowrap",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function Card({
  children,
  style,
}: React.PropsWithChildren<{ style?: ViewStyle }>) {
  const c = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.line,
          borderRadius: 16,
          padding: 16,
          gap: 12,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function Brand() {
  const c = useTheme();
  return (
    <Row>
      <View accessible={false} style={{ width: 32, height: 26 }}>
        {[
          [0, 12, 14],
          [10, 0, 18],
          [22, 16, 9],
        ].map(([left, top, size], i) => (
          <View
            key={i}
            style={{
              position: "absolute",
              left,
              top,
              width: size,
              height: size,
              borderRadius: size,
              backgroundColor: c.accent,
            }}
          />
        ))}
      </View>
      <T bold size={19}>
        bubble{" "}
        <T bold size={19} accent>
          health
        </T>
      </T>
    </Row>
  );
}
export function Btn({
  label,
  onPress,
  icon: Icon,
  kind = "primary",
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  kind?: "primary" | "secondary" | "danger";
  disabled?: boolean;
}) {
  const c = useTheme();
  const color =
    kind === "primary" ? c.onAccent : kind === "danger" ? c.error : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        justifyContent: "center",
        alignItems: "center",
        flexDirection: "row",
        gap: 8,
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: kind === "primary" ? c.accent : c.line,
        backgroundColor: kind === "primary" ? c.accent : c.raised,
        opacity: disabled ? 0.48 : pressed ? 0.78 : 1,
      })}
    >
      {Icon && <Icon size={18} color={color} />}
      <Text
        style={{
          fontSize: 15,
          fontWeight: "700",
          color,
          flexShrink: 1,
          textAlign: "center",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function IconBtn({
  label,
  icon: Icon,
  onPress,
  selected = false,
  disabled = false,
}: {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
}) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      accessibilityState={{ disabled, selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        minWidth: 48,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 12,
        backgroundColor: selected ? c.accent : c.raised,
        opacity: disabled ? 0.35 : pressed ? 0.7 : 1,
      })}
    >
      <Icon size={20} color={selected ? c.onAccent : c.text} />
    </Pressable>
  );
}
export function Choice<TValue extends string>({
  values,
  value,
  onChange,
  label,
}: {
  values: readonly TValue[];
  value: TValue;
  onChange: (s: TValue) => void;
  label?: string;
}) {
  const c = useTheme();
  return (
    <View style={{ gap: 5 }}>
      {label && (
        <T size={14} bold>
          {label}
        </T>
      )}
      <Row wrap>
        {values.map((v) => (
          <Pressable
            key={v}
            accessibilityRole="button"
            accessibilityState={{ selected: value === v }}
            onPress={() => onChange(v)}
            style={{
              minHeight: 48,
              justifyContent: "center",
              paddingHorizontal: 13,
              borderRadius: 12,
              backgroundColor: value === v ? c.tint : c.surface,
              borderColor: value === v ? c.accent : c.line,
              borderWidth: 1,
            }}
          >
            <T size={14} bold={value === v} accent={value === v}>
              {v}
            </T>
          </Pressable>
        ))}
      </Row>
    </View>
  );
}
export function Field({
  label,
  style,
  ...props
}: TextInputProps & { label: string }) {
  const c = useTheme();
  return (
    <View style={{ gap: 5, flexShrink: 1 }}>
      <T size={13} muted>
        {label}
      </T>
      <TextInput
        placeholderTextColor={c.muted}
        accessibilityLabel={label}
        {...props}
        style={[
          {
            minWidth: 0,
            minHeight: 48,
            paddingHorizontal: 12,
            paddingVertical: 9,
            borderWidth: 1,
            borderColor: c.line,
            backgroundColor: c.raised,
            borderRadius: 10,
            fontSize: 16,
            color: c.text,
          },
          style,
        ]}
      />
    </View>
  );
}
export function NumberField({
  label,
  value,
  onValue,
  decimal = false,
}: {
  label: string;
  value: number | null;
  onValue: (n: number | null) => void;
  decimal?: boolean;
}) {
  const [focus, setFocus] = useState(false),
    [raw, setRaw] = useState("");
  return (
    <Field
      label={label}
      keyboardType={decimal ? "decimal-pad" : "number-pad"}
      value={focus ? raw : value === null ? "" : String(value)}
      onFocus={() => {
        setRaw(value === null ? "" : String(value));
        setFocus(true);
      }}
      onBlur={() => setFocus(false)}
      onChangeText={(v) => {
        if (!(decimal ? /^\d{0,5}([.,]\d{0,3})?$/ : /^\d{0,4}$/).test(v))
          return;
        setRaw(v);
        const n = Number(v.replace(",", "."));
        onValue(v === "" || !Number.isFinite(n) ? null : n);
      }}
    />
  );
}
export function LinkRow({
  title,
  sub,
  icon: Icon = Dumbbell,
  onPress,
  detail,
}: {
  title: string;
  sub?: string;
  icon?: LucideIcon;
  onPress: () => void;
  detail?: string;
}) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 12,
        minHeight: 66,
        borderRadius: 14,
        backgroundColor: c.surface,
        borderWidth: 1,
        borderColor: c.line,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          backgroundColor: c.tint,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon size={20} color={c.accent} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <T bold>{title}</T>
        {sub && (
          <T size={13} muted>
            {sub}
          </T>
        )}
      </View>
      {detail && (
        <T size={12} muted>
          {detail}
        </T>
      )}
      <ChevronRight color={c.muted} size={17} />
    </Pressable>
  );
}
export function Heading({
  title,
  action,
  onPress,
}: {
  title: string;
  action?: string;
  onPress?: () => void;
}) {
  return (
    <Row style={{ justifyContent: "space-between" }}>
      <T size={20} bold style={{ flexShrink: 1 }}>
        {title}
      </T>
      {action && (
        <Pressable
          accessibilityRole="button"
          onPress={onPress}
          style={{ minHeight: 48, justifyContent: "center" }}
        >
          <T accent size={14} bold>
            {action} ↗
          </T>
        </Pressable>
      )}
    </Row>
  );
}
export function Empty({ title, body }: { title: string; body: string }) {
  return (
    <Card>
      <T bold>{title}</T>
      <T muted size={14}>
        {body}
      </T>
    </Card>
  );
}
export function Stat({
  label,
  value,
  icon: Icon = ArrowUpRight,
}: {
  label: string;
  value: string;
  icon?: LucideIcon;
}) {
  const c = useTheme();
  return (
    <Card style={{ flex: 1, minWidth: 125 }}>
      <Icon size={20} color={c.accent} />
      <T size={22} bold>
        {value}
      </T>
      <T muted size={13}>
        {label}
      </T>
    </Card>
  );
}
export function Screen({
  title,
  children,
  back = false,
  sub,
  focus = false,
}: React.PropsWithChildren<{
  title: string;
  back?: boolean;
  sub?: string;
  focus?: boolean;
}>) {
  const c = useTheme(),
    app = useApp();
  return (
    <SafeAreaView
      edges={["top", "left", "right", ...(back ? ["bottom" as const] : [])]}
      style={{ flex: 1, backgroundColor: c.bg }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            width: "100%",
            maxWidth: 680,
            alignSelf: "center",
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: 36,
            gap: 14,
          }}
        >
          <Row style={{ justifyContent: "space-between" }}>
            {back ? (
              <IconBtn
                label="Go back"
                icon={ArrowLeft}
                onPress={() =>
                  router.canGoBack() ? router.back() : router.replace("/")
                }
              />
            ) : (
              <Brand />
            )}
            {app.online && app.profile && !app.repo?.localOnly && (app.queue.length>0 || app.busy || app.cloudError) && <Pressable accessibilityRole="button" accessibilityLabel="View sync status" onPress={()=>router.navigate('/sync')} style={{minHeight:48,justifyContent:'center'}}><T size={13} muted>{app.busy?'Syncing…':app.cloudError||app.queue.some(q=>q.problem)?'Review sync':app.queue.length+' pending'}</T></Pressable>}
            {!app.online && (
              <Row>
                <CloudOff size={16} color={c.muted} />
                <T size={12} muted>
                  Offline
                </T>
              </Row>
            )}
          </Row>
          <View style={{ gap: 4, marginTop: 8 }}>
            {sub && (
              <T size={13} muted>
                {sub}
              </T>
            )}
            <T size={32} bold>
              {title}
            </T>
          </View>
          {!focus && app.active && (
            <LinkRow
              icon={Play}
              title="Resume workout"
              sub={app.active.name}
              onPress={() => router.push("/workout-session")}
            />
          )}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function Confirm({
  title,
  detail,
  accept,
  onAccept,
  onClose,
}: {
  title: string;
  detail: string;
  accept: string;
  onAccept: () => void;
  onClose: () => void;
}) {
  const c = useTheme();
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,.68)",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <View
          accessibilityViewIsModal
          style={{
            maxWidth: 460,
            width: "100%",
            alignSelf: "center",
            backgroundColor: c.surface,
            borderRadius: 20,
            gap: 16,
            padding: 22,
          }}
        >
          <T size={22} bold>
            {title}
          </T>
          <T muted>{detail}</T>
          <Btn
            label={accept}
            onPress={() => {
              onClose();
              onAccept();
            }}
          />
          <Btn kind="secondary" label="Go back" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}
export function Notice() {
  const c = useTheme(),
    { notice, notify } = useUI();
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => notify(""), 9000);
    return () => clearTimeout(t);
  }, [notice, notify]);
  return notice ? (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{
        position: "absolute",
        bottom: 80,
        left: 16,
        right: 16,
        padding: 12,
        borderRadius: 12,
        backgroundColor: c.raised,
        borderColor: c.line,
        borderWidth: 1,
      }}
    >
      <Row>
        <T style={{ flex: 1 }}>{notice}</T>
        <IconBtn icon={X} label="Dismiss message" onPress={() => notify("")} />
      </Row>
    </View>
  ) : null;
}
export function Loading() {
  const c = useTheme();
  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: c.bg,
      }}
    >
      <ActivityIndicator
        accessibilityLabel="Loading training log"
        color={c.accent}
      />
    </View>
  );
}
