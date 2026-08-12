import type { Group } from "three";

export interface PlateData {
  index: number;
  objectIds: number[];
  group: Group | null;
  bedCenterX?: number;
  bedCenterZ?: number;
  bedSize?: number;
}

export interface ObjectPartMeta {
  extruder: number | null;
  parts: { extruder: number | null; faces: number }[];
}

export interface MeshData {
  vertices: Float32Array;
  indices: Uint32Array;
  objectId: number;
  triangleCount: number;
}

export interface ComponentRef {
  path: string;
  objectId: number;
  transform: THREE.Matrix4;
}

export interface SliceResult {
  success: boolean;
  gcodePath?: string;
  gcodeSize?: number;
  gcodeName?: string;
  error?: string;
  details?: string;
}

export interface HealthResponse {
  status: string;
  slicer: string;
  version: string;
  orcaCli: boolean;
  orcaData: boolean;
}

// ---- Profile types ----
export interface MachineProfile {
  name: string;
  printer_model: string;
  nozzle_diameter: string[];
  /** Raw printable_area string, e.g. "0x0,260x0,260x260,0x260" */
  printable_area: string;
  /** Parsed bed width in mm (max X of printable_area) */
  bed_width: number;
  /** Parsed bed depth in mm (max Y of printable_area) */
  bed_depth: number;
  /** Max printable height in mm */
  printable_height: number;
  /** Default process profile name from machine JSON */
  default_print_profile: string;
  /** Default filament profile names from machine JSON */
  default_filament_profile: string[];
}

export interface NamedProfile {
  name: string;
  compatible_printers: string[];
}

export interface ProfilesData {
  machines: MachineProfile[];
  processes: NamedProfile[];
  filaments: NamedProfile[];
}

export interface SliceParams {
  machine: string;
  process: string;
  filament: string;
}

/** Support settings (mapped 1:1 to OrcaSlicer process config keys) */
export interface SupportSettings {
  /** enable_support */
  enabled: boolean;
  /** support_type */
  type: string;
  /** support_threshold_angle (degrees) */
  thresholdAngle: number;
  /** support_threshold_overlap — "50%" or absolute mm like "2" */
  thresholdOverlap: string;
  /** support_on_build_plate_only */
  onBuildPlateOnly: boolean;
}

export const SUPPORT_TYPES: { value: string; label: string }[] = [
  { value: "normal(auto)", label: "普通(自动)" },
  { value: "normal(manual)", label: "普通(手动)" },
  { value: "tree(auto)", label: "树状(自动)" },
  { value: "tree(manual)", label: "树状(手动)" },
  { value: "tree(strong)", label: "树状(强)" },
  { value: "tree(hybrid)", label: "树状(混合)" },
  { value: "tree(organic)", label: "有机树" },
];

export const DEFAULT_SUPPORT: SupportSettings = {
  enabled: false,
  type: "normal(auto)",
  thresholdAngle: 30,
  thresholdOverlap: "50%",
  onBuildPlateOnly: false,
};

/** Strength process settings (mapped 1:1 to OrcaSlicer process config keys) */
export interface StrengthSettings {
  /** wall_loops */
  wallLoops: number;
  /** top_shell_layers */
  topShellLayers: number;
  /** top_shell_thickness (mm) */
  topShellThickness: number;
  /** top_shell_density (%) — null = not set */
  topShellDensity: number | null;
  /** top_surface_pattern */
  topSurfacePattern: string;
  /** bottom_shell_layers */
  bottomShellLayers: number;
  /** bottom_shell_thickness (mm) */
  bottomShellThickness: number;
  /** bottom_shell_density (%) — null = not set */
  bottomShellDensity: number | null;
  /** bottom_surface_pattern */
  bottomSurfacePattern: string;
  /** sparse_infill_density — "15%" or "10" */
  sparseInfillDensity: string;
  /** infill_every_layers (every N layers of print, 1 = every layer) */
  infillEveryLayers: number;
  /** sparse_infill_pattern */
  sparseInfillPattern: string;
  /** internal_solid_infill_pattern */
  internalSolidInfillPattern: string;
}

/** OrcaSlicer SurfacePattern enum values */
export const SURFACE_PATTERNS: { value: string; label: string }[] = [
  { value: "monotonicline", label: "单调线" },
  { value: "monotonic", label: "单调" },
  { value: "rectilinear", label: "直线" },
  { value: "alignedrectilinear", label: "对齐直线" },
  { value: "zigzag", label: "锯齿" },
  { value: "smooth", label: "平滑" },
];

/** OrcaSlicer InfillPattern enum values (common ones) */
export const INFILL_PATTERNS: { value: string; label: string }[] = [
  { value: "grid", label: "网格" },
  { value: "rectilinear", label: "直线" },
  { value: "alignedrectilinear", label: "对齐直线" },
  { value: "gyroid", label: "螺旋" },
  { value: "honeycomb", label: "蜂窝" },
  { value: "triangular", label: "三角" },
  { value: "cubic", label: "立方" },
  { value: "lightning", label: "闪电" },
  { value: "cross", label: "十字" },
  { value: "monotonicline", label: "单调线" },
  { value: "monotonic", label: "单调" },
  { value: "zigzag", label: "锯齿" },
];

export const DEFAULT_STRENGTH: StrengthSettings = {
  wallLoops: 2,
  topShellLayers: 5,
  topShellThickness: 1,
  topShellDensity: null,
  topSurfacePattern: "monotonicline",
  bottomShellLayers: 3,
  bottomShellThickness: 0,
  bottomShellDensity: null,
  bottomSurfacePattern: "monotonic",
  sparseInfillDensity: "15%",
  infillEveryLayers: 1,
  sparseInfillPattern: "grid",
  internalSolidInfillPattern: "monotonic",
};

/** Quality process settings (OrcaSlicer process/filament config keys) */
export interface QualitySettings {
  /** layer_height (mm) */
  layerHeight: number;
  /** initial_layer_print_height (mm) */
  initialLayerHeight: number;
  /** line_width (mm) */
  lineWidth: number;
  /** outer_wall_line_width (mm) */
  outerWallLineWidth: number;
  /** inner_wall_line_width (mm) */
  innerWallLineWidth: number;
  /** top_surface_line_width (mm) */
  topSurfaceLineWidth: number;
  /** sparse_infill_line_width (mm) */
  infillLineWidth: number;
  /** print_speed (mm/s) */
  printSpeed: number;
  /** outer_wall_speed (mm/s) */
  outerWallSpeed: number;
  /** inner_wall_speed (mm/s) */
  innerWallSpeed: number;
  /** top_surface_speed (mm/s) */
  topSurfaceSpeed: number;
  /** sparse_infill_speed (mm/s) */
  infillSpeed: number;
  /** travel_speed (mm/s) */
  travelSpeed: number;
  /** bed_temperature_initial_layer (C) */
  bedTemperature: number;
  /** print_temperature (C) */
  nozzleTemperature: number;
}

export const DEFAULT_QUALITY: QualitySettings = {
  layerHeight: 0.2,
  initialLayerHeight: 0.2,
  lineWidth: 0.42,
  outerWallLineWidth: 0.42,
  innerWallLineWidth: 0.42,
  topSurfaceLineWidth: 0.42,
  infillLineWidth: 0.42,
  printSpeed: 200,
  outerWallSpeed: 150,
  innerWallSpeed: 200,
  topSurfaceSpeed: 150,
  infillSpeed: 200,
  travelSpeed: 350,
  bedTemperature: 55,
  nozzleTemperature: 220,
};

/** Per-plate layout: user transform (3MF 12-number matrix) + object instances */
export interface ObjectInstance {
  /** 3MF object id this instance renders */
  objId: number;
  /** 12-number column-major 3x4 matrix in 3MF space (final placement) */
  matrix: number[];
}

export interface PlateLayout {
  /** User transform applied to all instances, 3MF-space 12 numbers */
  userMatrix: number[];
  /** Instances (base matrices include the original build transform) */
  instances: ObjectInstance[];
}
