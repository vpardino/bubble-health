import { useColorScheme } from "react-native";
import { useApp } from "../services/app";
import {dark,light} from "./palettes";
export function useTheme() {
  const { settings } = useApp();
  const system = useColorScheme();
  const isDark =
    settings.theme === "system"
      ? system !== "light"
      : settings.theme === "dark";
  return { ...(isDark ? dark : light), isDark };
}
export const space = [4, 8, 12, 16, 20, 24, 32] as const;
