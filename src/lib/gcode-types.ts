// Shared types and constants for g-code preview.
// This file is safe to import from both client and server.

export interface TypeStats {
  /** Total path length in mm */
  length: number;
  /** Filament extruded in mm */
  extrusion: number;
  /** Estimated time in seconds */
  time: number;
  /** Estimated filament mass in grams */
  mass: number;
}

export interface ParsedGCode {
  layers: LayerData[];
  totalLayers: number;
  boundingBox: { min: number[]; max: number[] };
  allTypes: string[];
  /** Global stats keyed by type */
  stats: Record<string, TypeStats>;
  /** Total estimated print time in seconds */
  totalTime: number;
  /** Total filament extrusion in mm */
  totalExtrusion: number;
  /** Total estimated filament mass in grams */
  totalMass: number;
}

export interface ToolpathPath {
  type: string;
  /** Flat polyline positions: [x, y, z, x, y, z, ...] */
  points: number[];
  start: [number, number, number];
  end: [number, number, number];
  length: number;
  extrusion: number;
  time: number;
  mass: number;
  layerHeight: number;
  layerTime: number;
  lineWidth: number;
  fanSpeed: number;
  temperature: number;
}

export interface LayerData {
  z: number;
  /** Ordered path list within the layer, used for playback and partial reveal. */
  paths: ToolpathPath[];
  /** Per-type stats for this layer */
  stats: Record<string, TypeStats>;
  /** Estimated time for this layer in seconds */
  time: number;
}

// ---- Type colors (matching OrcaSlicer/CrealityPrint visual style) ----

export const TYPE_COLORS: Record<string, string> = {
  // Walls
  "WALL-OUTER": "#ff6600",      // 外墙 - orange
  "WALL-INNER": "#00ced1",      // 内墙 - cyan
  "OVERHANG-WALL": "#4169e1",   // 悬垂墙 - royal blue

  // Top / bottom / skin
  "TOP-SURFACE": "#ff3366",     // 顶面 - pink/red
  "SKIN": "#ff6699",            // 表面 - light pink
  "BOTTOM-SURFACE": "#ff99aa",  // 底面 - pale pink

  // Infill
  "FILL": "#3498db",            // 填缝/填充 - blue
  "INTERNAL-INFILL": "#5dade2", // 内部填充 - light blue
  "SOLID-FILL": "#2980b9",      // 实心填充 - dark blue
  "BRIDGE": "#85c1e9",          // 桥接 - sky blue
  "GAP-FILL": "#aed6f1",        // 缝隙填充 - very light blue

  // Support
  "SUPPORT": "#2ecc71",         // 支撑 - green
  "SUPPORT-INTERFACE": "#82e0aa", // 支撑面 - light green
  "SUPPORT-TRANSITION": "#27ae60", // 支撑过渡 - dark green

  // Adhesion / prime
  "SKIRT": "#e74c3c",           // 裙边 - red
  "BRIM": "#e67e22",            // 帽檐 - dark orange
  "PRIME-TOWER": "#f39c12",     // 擦料塔/_prime tower - amber
  "WIPE-TOWER": "#f1c40f",      // 擦拭塔 - yellow

  // Non-extrusion moves
  "TRAVEL": "#555555",          // 空驶 - gray
  "RETRACT": "#ff00ff",         // 回抽 - magenta
  "WIPE": "#f4d03f",            // 擦拭 - yellow
  "TOOLCHANGE": "#9b59b6",      // 换工具 - purple

  // Custom
  "CUSTOM": "#1abc9c",          // 自定义 - teal

  // Fallback
  "unknown": "#888888",
};

// ---- Line widths in pixels for the 3D preview (LineMaterial.linewidth) ----

export const TYPE_LINE_WIDTHS: Record<string, number> = {
  "WALL-OUTER": 4,
  "WALL-INNER": 3.5,
  "OVERHANG-WALL": 3.5,
  "TOP-SURFACE": 3,
  "SKIN": 3,
  "BOTTOM-SURFACE": 3,
  "FILL": 2.5,
  "INTERNAL-INFILL": 2.5,
  "SOLID-FILL": 2.5,
  "BRIDGE": 2.5,
  "GAP-FILL": 2,
  "SUPPORT": 3,
  "SUPPORT-INTERFACE": 3,
  "SUPPORT-TRANSITION": 3,
  "SKIRT": 3,
  "BRIM": 3,
  "PRIME-TOWER": 2.5,
  "WIPE-TOWER": 2.5,
  "TRAVEL": 1,
  "RETRACT": 1,
  "WIPE": 1.5,
  "TOOLCHANGE": 1,
  "CUSTOM": 2.5,
  "unknown": 2,
};

export function getTypeLineWidth(type: string): number {
  return TYPE_LINE_WIDTHS[type] || TYPE_LINE_WIDTHS.unknown;
}

// ---- Line widths per type (in world units, approximate extrusion width) ----

export const TYPE_WIDTHS: Record<string, number> = {
  "WALL-OUTER": 0.45,
  "WALL-INNER": 0.45,
  "OVERHANG-WALL": 0.45,
  "TOP-SURFACE": 0.42,
  "SKIN": 0.42,
  "BOTTOM-SURFACE": 0.42,
  "FILL": 0.42,
  "INTERNAL-INFILL": 0.42,
  "SOLID-FILL": 0.42,
  "BRIDGE": 0.42,
  "GAP-FILL": 0.30,
  "SUPPORT": 0.40,
  "SUPPORT-INTERFACE": 0.40,
  "SUPPORT-TRANSITION": 0.40,
  "SKIRT": 0.42,
  "BRIM": 0.42,
  "PRIME-TOWER": 0.42,
  "WIPE-TOWER": 0.42,
  "TRAVEL": 0.10,
  "RETRACT": 0.10,
  "WIPE": 0.10,
  "TOOLCHANGE": 0.10,
  "CUSTOM": 0.42,
  "unknown": 0.35,
};

// ---- Chinese labels ----

export const TYPE_LABELS: Record<string, string> = {
  "WALL-OUTER": "外墙",
  "WALL-INNER": "内墙",
  "OVERHANG-WALL": "悬垂墙",
  "TOP-SURFACE": "顶面",
  "SKIN": "顶面/表面",
  "BOTTOM-SURFACE": "底面",
  "FILL": "填缝",
  "INTERNAL-INFILL": "内部填充",
  "SOLID-FILL": "实心填充",
  "BRIDGE": "桥接",
  "GAP-FILL": "缝隙填充",
  "SUPPORT": "支撑",
  "SUPPORT-INTERFACE": "支撑面",
  "SUPPORT-TRANSITION": "支撑过渡",
  "SKIRT": "裙边",
  "BRIM": "帽檐",
  "PRIME-TOWER": "擦料塔",
  "WIPE-TOWER": "擦拭塔",
  "TRAVEL": "空驶",
  "RETRACT": "回抽",
  "WIPE": "擦拭",
  "TOOLCHANGE": "换工具",
  "CUSTOM": "自定义",
  "unknown": "未知",
};

export function getTypeLabel(type: string): string {
  return TYPE_LABELS[type] || type;
}

export function getTypeColor(type: string): string {
  return TYPE_COLORS[type] || TYPE_COLORS.unknown;
}

export function getTypeWidth(type: string): number {
  return TYPE_WIDTHS[type] || TYPE_WIDTHS.unknown;
}
