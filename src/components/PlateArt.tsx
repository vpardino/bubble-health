import Svg, { Circle, G, Path } from "react-native-svg";
import { useTheme } from "../theme";
export function PlateArt({ size = 145 }: { size?: number }) {
  const c = useTheme();
  return (
    <Svg accessible={false} width={size} height={size} viewBox="0 0 160 160">
      <G rotation={-28} origin="80,80">
        {[0, 6, 12].map((x, i) => (
          <G key={x} x={x}>
            <Circle
              cx={72}
              cy={78}
              r={58}
              fill={c.plate}
              stroke={i === 2 ? c.accent : c.bg}
              strokeWidth={2}
            />
          </G>
        ))}
        {[48, 41, 19, 12].map((r) => (
          <Circle
            key={r}
            cx={84}
            cy={78}
            r={r}
            fill={r === 12 ? c.bg : "none"}
            stroke={c.accent}
            strokeWidth={r === 41 ? 1 : 2}
          />
        ))}
        {[0, 120, 240].map((angle) => (
          <Path
            key={angle}
            rotation={angle}
            origin="84,78"
            d="M 64 53 Q 84 38 104 53"
            stroke={c.bg}
            strokeWidth={8}
            fill="none"
            strokeLinecap="round"
          />
        ))}
      </G>
    </Svg>
  );
}
