import { useState } from "react";
import { View } from "react-native";
import Svg, { Line, Path, Circle, Rect } from "react-native-svg";
import { line } from "d3-shape";
import { useTheme } from "../theme";
import { Card, T, Row, Btn } from "./ui";
export type Point = { at: string; value: number };
export function ProgressChart({
  title,
  points,
  unit,
  empty,
  bars = false,
}: {
  title: string;
  points: Point[];
  unit: string;
  empty: string;
  bars?: boolean;
}) {
  const c = useTheme(),
    [details, setDetails] = useState(false);
  const series = [...points].sort((a, b) => a.at.localeCompare(b.at));
  if (!series.length)
    return (
      <Card>
        <T bold size={18}>
          {title}
        </T>
        <T muted size={14}>
          {empty}
        </T>
      </Card>
    );
  const values = series.map((p) => p.value),
    low = bars ? 0 : Math.min(...values),
    high = Math.max(...values),
    first = Date.parse(series[0].at),
    last = Date.parse(series[series.length - 1].at);
  const x = (p: Point) =>
    last === first
      ? 150
      : 8 + (284 * (Date.parse(p.at) - first)) / (last - first);
  const y = (p: Point) =>
    high === low ? 47 : 83 - (72 * (p.value - low)) / (high - low);
  const date = (at: string) =>
    new Date(at).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "2-digit",
    });
  const fmt = (v: number) =>
    v.toLocaleString(undefined, { maximumFractionDigits: 1 });
  return (
    <Card>
      <T bold size={18}>
        {title}
      </T>
      <T size={27} bold>
        {fmt(values[values.length - 1])}{" "}
        <T size={16} muted>
          {unit}
        </T>
      </T>
      <View
        accessible
        accessibilityLabel={
          title +
          ", " +
          series.length +
          " observations. Range " +
          fmt(low) +
          " to " +
          fmt(high) +
          " " +
          unit +
          ". Latest " +
          fmt(values[values.length - 1]) +
          " " +
          unit +
          "."
        }
      >
        <Row>
          <View style={{ justifyContent: "space-between", height: 90 }}>
            <T size={11} muted>
              {fmt(high)}
            </T>
            {low !== high && (
              <T size={11} muted>
                {fmt(low)}
              </T>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Svg
              height={96}
              width="100%"
              viewBox="0 0 300 96"
              preserveAspectRatio="none"
            >
              {[12, 47, 83].map((yy) => (
                <Line
                  key={yy}
                  x1="0"
                  y1={yy}
                  x2="300"
                  y2={yy}
                  stroke={c.line}
                  strokeWidth="1"
                />
              ))}
              {!bars && <Path
                d={line<Point>().x(x).y(y)(series) ?? ""}
                stroke={c.accent}
                fill="none"
                strokeWidth={2.5}
              />}
              {bars ? series.map((p,i)=><Rect key={i} x={x(p)-3} y={y(p)} width={6} height={high===0?0:83-y(p)} rx={2} fill={c.accent}/>) : series.map((p, i) => (
                <Circle
                  key={i}
                  cx={x(p)}
                  cy={y(p)}
                  r={series.length > 50 ? 1.5 : 3.5}
                  fill={c.accent}
                />
              ))}
            </Svg>
          </View>
        </Row>
        <Row style={{ justifyContent: "space-between" }}>
          <T muted size={12}>
            {date(series[0].at)}
          </T>
          {last !== first && (
            <T muted size={12}>
              {date(series[series.length - 1].at)}
            </T>
          )}
        </Row>
      </View>
      <Btn
        kind="secondary"
        label={details ? "Hide values" : "See " + series.length + " values"}
        onPress={() => setDetails(!details)}
      />
      {details &&
        series.map((p, i) => (
          <T key={i} size={14}>
            {date(p.at)} · {fmt(p.value)} {unit}
          </T>
        ))}
    </Card>
  );
}
