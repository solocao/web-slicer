"use client";

import {
  getTypeColor,
  getTypeLabel,
  getTypeWidth,
  type ParsedGCode,
  type ToolpathPath,
} from "./gcode-types";

export type PreviewColorMode =
  | "toolpath"
  | "speed"
  | "layerHeight"
  | "lineWidth"
  | "flow"
  | "layerTime"
  | "fanSpeed"
  | "temperature"
  | "time"
  | "length"
  | "mass"
  | "extrusion";

export const PREVIEW_COLOR_MODE_OPTIONS: { value: PreviewColorMode; label: string }[] = [
  { value: "toolpath", label: "走线类型" },
  { value: "speed", label: "打印速度" },
  { value: "layerHeight", label: "层高" },
  { value: "lineWidth", label: "线宽" },
  { value: "flow", label: "流量" },
  { value: "layerTime", label: "层时间" },
  { value: "time", label: "路径耗时" },
  { value: "length", label: "路径长度" },
  { value: "mass", label: "耗材重量" },
  { value: "extrusion", label: "挤出量" },
  { value: "fanSpeed", label: "风扇速度" },
  { value: "temperature", label: "温度" },
];

export type PreviewColorSchemeRow = {
  key: string;
  label: string;
  color: string;
  visible: boolean;
  interactive: boolean;
  type?: string;
};

type ScalarBin = {
  min: number;
  max: number;
  color: string;
  label: string;
};

export type PreviewColorScale = {
  mode: PreviewColorMode;
  bins: ScalarBin[];
};

const HEAT_COLORS = ["#2563eb", "#0891b2", "#10b981", "#f59e0b", "#ef4444"];

export function buildPreviewColorSchemeRows(
  preview: ParsedGCode | null | undefined,
  visibleTypes: Set<string>,
  mode: PreviewColorMode
): PreviewColorSchemeRow[] {
  if (!preview) return [];

  if (mode === "toolpath") {
    return [...preview.allTypes]
      .map((type) => ({
        key: type,
        label: getTypeLabel(type),
        color: getTypeColor(type),
        visible: visibleTypes.has(type),
        interactive: true,
        type,
        time: preview.stats[type]?.time || 0,
      }))
      .sort((a, b) => b.time - a.time)
      .map(({ time: _time, ...row }) => row);
  }

  return getPreviewColorScale(preview, mode).bins.map((bin, index) => ({
    key: `${mode}-${index}`,
    label: bin.label,
    color: bin.color,
    visible: true,
    interactive: false,
  }));
}

export function getPreviewColorScale(
  preview: ParsedGCode | null | undefined,
  mode: PreviewColorMode
): PreviewColorScale {
  if (!preview || mode === "toolpath") {
    return { mode, bins: [] };
  }

  const values = preview.layers.flatMap((layer) =>
    layer.paths.map((path) => getPathMetricValue(path, mode))
  );

  const finiteValues = values.filter((value) => Number.isFinite(value));
  if (finiteValues.length === 0) {
    return { mode, bins: [] };
  }

  const min = Math.min(...finiteValues);
  const max = Math.max(...finiteValues);

  if (Math.abs(max - min) < 1e-9) {
    return {
      mode,
      bins: [
        {
          min,
          max,
          color: HEAT_COLORS[2],
          label: formatSingleValueLabel(mode, min),
        },
      ],
    };
  }

  const step = (max - min) / HEAT_COLORS.length;
  const bins = HEAT_COLORS.map((color, index) => {
    const start = min + step * index;
    const end = index === HEAT_COLORS.length - 1 ? max : min + step * (index + 1);
    return {
      min: start,
      max: end,
      color,
      label: `${formatMetricValue(mode, start)} - ${formatMetricValue(mode, end)}`,
    };
  });

  return { mode, bins };
}

export function getPreviewPathColor(
  path: ToolpathPath,
  mode: PreviewColorMode,
  scale?: PreviewColorScale
): string {
  if (mode === "toolpath") {
    return getTypeColor(path.type);
  }

  const resolvedScale = scale ?? { mode, bins: [] };
  const value = getPathMetricValue(path, mode);
  const bin = resolvedScale.bins.find((item, index) =>
    index === resolvedScale.bins.length - 1
      ? value >= item.min && value <= item.max
      : value >= item.min && value < item.max
  );

  return bin?.color || HEAT_COLORS[0];
}

const FILAMENT_DIAMETER = 1.75;
const FILAMENT_AREA = Math.PI * Math.pow(FILAMENT_DIAMETER / 2, 2);

function getPathMetricValue(path: ToolpathPath, mode: Exclude<PreviewColorMode, "toolpath">): number {
  switch (mode) {
    case "speed":
      return path.time > 0 ? path.length / path.time : 0;
    case "layerHeight":
      return path.layerHeight;
    case "lineWidth":
      return path.lineWidth || getTypeWidth(path.type);
    case "flow":
      return path.time > 0 ? (path.extrusion * FILAMENT_AREA) / path.time : 0;
    case "layerTime":
      return path.layerTime;
    case "fanSpeed":
      return path.fanSpeed;
    case "temperature":
      return path.temperature;
    case "time":
      return path.time;
    case "length":
      return path.length;
    case "mass":
      return path.mass;
    case "extrusion":
      return path.extrusion;
    default:
      return 0;
  }
}

function formatSingleValueLabel(mode: Exclude<PreviewColorMode, "toolpath">, value: number) {
  return `全部 · ${formatMetricValue(mode, value)}`;
}

function formatMetricValue(mode: Exclude<PreviewColorMode, "toolpath">, value: number) {
  switch (mode) {
    case "speed":
      return `${value.toFixed(1)} mm/s`;
    case "layerHeight":
      return `${value.toFixed(2)} mm`;
    case "lineWidth":
      return `${value.toFixed(2)} mm`;
    case "flow":
      return `${value.toFixed(1)} mm3/s`;
    case "layerTime":
      return `${value.toFixed(1)} s`;
    case "fanSpeed":
      return `${value.toFixed(0)} %`;
    case "temperature":
      return `${value.toFixed(0)} °C`;
    case "time":
      return `${value.toFixed(1)} s`;
    case "length":
      return value >= 1000 ? `${(value / 1000).toFixed(2)} m` : `${value.toFixed(0)} mm`;
    case "mass":
      return `${value.toFixed(value < 0.1 ? 3 : 2)} g`;
    case "extrusion":
      return value >= 1000 ? `${(value / 1000).toFixed(2)} m` : `${value.toFixed(0)} mm`;
    default:
      return String(value);
  }
}
