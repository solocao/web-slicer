export type ViewMode = 'prepare' | 'preview' | 'device';

export type TransformTool = 'select' | 'move' | 'scale' | 'rotate' | 'layflat' | 'arrange' | 'cut' | 'paint';

export type MeshType = 'benchy' | 'cube' | 'vase' | 'gear' | 'dragon' | 'rocket' | 'custom';

export interface Model3D {
  id: string;
  name: string;
  meshType: MeshType;
  position: [number, number, number]; // X, Y, Z on bed (mm)
  rotation: [number, number, number]; // Euler angles (deg)
  scale: [number, number, number]; // Factors (1.0 = 100%)
  color: string;
  filamentSlot: number; // 0, 1, 2, 3
  visible: boolean;
  locked: boolean;
  plateId: string;
  customStlBuffer?: ArrayBuffer;
  dimensions?: [number, number, number]; // bounding size (mm)
}

export interface FilamentSlot {
  id: number;
  name: string;
  type: string; // PLA, PETG, ABS, TPU, PLA-CF
  color: string;
  vendor: string;
  nozzleTemp: number;
  bedTemp: number;
  spoolWeightGrams: number;
  remainingPercent: number;
}

export interface PrinterProfile {
  id: string;
  name: string;
  brand: string;
  bedSize: [number, number, number]; // X, Y, Z mm
  nozzleDiameter: number; // mm
  plateType: 'PEI Textured' | 'PEI Smooth' | 'Engineering Plate' | 'Cool Plate';
  maxSpeed: number; // mm/s
  hasAMS: boolean;
  connectionStatus: 'connected' | 'printing' | 'idle' | 'offline';
  ipAddress: string;
}

export interface SlicerSettings {
  // Quality
  presetName: string;
  layerHeight: number;
  firstLayerHeight: number;
  lineWidth: number;
  
  // Walls
  wallLoops: number;
  topShellLayers: number;
  bottomShellLayers: number;
  seamPosition: 'aligned' | 'back' | 'nearest' | 'random';

  // Infill
  infillDensity: number; // 0-100%
  infillPattern: 'gyroid' | 'grid' | 'honeycomb' | 'cubic' | 'triangles';
  infillAngle: number;

  // Support
  supportEnabled: boolean;
  supportStyle: 'tree' | 'normal';
  supportThresholdAngle: number;
  supportOnBedOnly: boolean;
  supportDensity: number;

  // Speed
  outerWallSpeed: number;
  innerWallSpeed: number;
  infillSpeed: number;
  travelSpeed: number;
  initialLayerSpeed: number;

  // Temperature & Cooling
  nozzleTemp: number;
  bedTemp: number;
  fanSpeedPercent: number;
  retractionDistance: number;
}

export interface Plate {
  id: string;
  name: string;
  active: boolean;
}

export interface SliceResult {
  isSliced: boolean;
  isSlicing: boolean;
  progress: number;
  estimatedTimeMinutes: number;
  filamentWeightGrams: number;
  filamentLengthMeters: number;
  estimatedCostUSD: number;
  totalLayers: number;
  featureBreakdown: {
    outerWallPct: number;
    innerWallPct: number;
    infillPct: number;
    supportPct: number;
    travelPct: number;
  };
}

export type FeatureType = 'outerWall' | 'innerWall' | 'infill' | 'support' | 'skirt' | 'travel';

export interface CameraPreset {
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}
