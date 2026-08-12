"use client";

import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from "react";
import type { AmbientLight, DirectionalLight } from "three";
import type {
  ObjectInstance,
  PlateData,
  PlateLayout,
  ProfilesData,
  QualitySettings,
  SliceParams,
  SupportSettings,
  StrengthSettings,
} from "@/lib/types";
import { DEFAULT_SUPPORT, DEFAULT_STRENGTH, DEFAULT_QUALITY } from "@/lib/types";
import { identity12, mat12To4, mat4To12, mirrorX12, multiply12, threeTo3mf, translation12 } from "@/lib/transform";
import JSZip from "jszip";
import {
  parseFilamentColors,
    parseProjectMachineGeometry,
  parsePlatesFromConfig,
  parseObjectParts,
  parse3dmodel,
  parseExternalModelMesh,
  normalizePath,
  hexToRgb,
} from "@/lib/parser";
import type { ParsedGCode } from "@/lib/gcode-types";
import * as THREE from "three";

/* ---- Theme ---- */
export type Theme = "dark" | "light";

/* ---- Lighting ---- */
const LIGHT_DEFAULTS = { ambient: 0.75, key: 1.0, fill: 0.5, back: 0.35 };

/* ---- App State ---- */
export interface AppState {
  plates: PlateData[];
  currentPlate: number;
  filamentColors: string[];
  /** Selected machine's bed dimensions (mm) */
  bedWidth: number;
  bedDepth: number;
  /** Selected machine's max print height (mm) */
  printableHeight: number;
  theme: Theme;
  showBed: boolean;
  showGrid: boolean;
  autoRotate: boolean;
  lightValues: typeof LIGHT_DEFAULTS;
  currentFile: File | null;
  sliceEnabled: boolean;
  sliceProgress: string;
  slicePercent: number;
  sliceError: string | null;
  sliceResultUrl: string | null;
  /** Project 3MF (with g-code) download URL after slicing */
  project3mfUrl: string | null;
  /** All g-code files (multi-plate) */
  gcodeList: { name: string; size: number; base64: string }[] | null;
  /** Model pre-flight info from OrcaSlicer --info */
  modelInfo: {
    sizeX: number; sizeY: number; sizeZ: number;
    facets: number; manifold: boolean; volume: number;
  } | null;

  // G-code preview
  viewMode: "model" | "gcode";
  gcodePreview: ParsedGCode | null;
  gcodeLayerIndex: number;
  gcodeVisibleTypes: Set<string>;

  // Model layout (per-plate user transforms + object instances)
  plateLayouts: Record<number, PlateLayout>;
  quality: QualitySettings;

  // Profile state
  profiles: ProfilesData | null;
  sliceParams: SliceParams;
  support: SupportSettings;
  strength: StrengthSettings;

  // Computed - processes/filaments compatible with selected machine
  compatibleProcesses: string[];
  compatibleFilaments: string[];
  /** Full profile of the currently selected machine */
  selectedMachine: import("@/lib/types").MachineProfile | null;
}

type SafeModelInfo = {
  sizeX: number;
  sizeY: number;
  sizeZ: number;
  facets: number;
  manifold: boolean;
  volume: number;
};

interface AppContextType extends AppState {
  setTheme: (t: Theme) => void;
  toggleBed: () => void;
  toggleGrid: () => void;
  toggleAutoRotate: () => void;
  updateLight: (key: keyof typeof LIGHT_DEFAULTS, val: number) => void;
  resetLight: () => void;
  switchPlate: (idx: number) => void;
  loadFile: (file: File) => Promise<void>;
  doSlice: () => Promise<void>;
  downloadGcode: () => void;
  downloadProject3mf: () => void;
  downloadStl: () => Promise<void>;
  downloadAllGcode: () => void;
  resetCamera: () => void;
  setSliceParam: (key: keyof SliceParams, val: string) => void;
  setSupport: (patch: Partial<SupportSettings>) => void;
  setStrength: (patch: Partial<StrengthSettings>) => void;
  setQuality: (patch: Partial<QualitySettings>) => void;

  // Process presets (save / load / import / export)
  presets: Record<string, unknown>;
  savePreset: (name: string) => void;
  loadPreset: (name: string) => void;
  deletePreset: (name: string) => void;
  exportPreset: (name: string) => void;
  importPreset: (jsonText: string) => boolean;

  // Model layout operations
  setPlateUserMatrix: (plateIdx: number, matrix12: number[]) => void;
  mirrorPlate: (plateIdx: number) => void;
  resetPlate: (plateIdx: number) => void;
  addArray: (plateIdx: number, nx: number, ny: number, dx: number, dy: number) => void;
  autoArrange: (plateIdx: number) => void;

  // Undo / redo
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;

  // Multi-plate management
  createPlate: () => void;
  deletePlate: (plateIdx: number) => void;
  moveObject: (plateIdx: number, objId: number, targetIdx: number) => void;
    getOriginalBuildMatrix: (objId: number) => number[] | null;

  // G-code preview controls
  setViewMode: (mode: "model" | "gcode") => void;
  setGcodeLayerIndex: (idx: number) => void;
  toggleGcodeType: (type: string) => void;

  // scene refs — set by Viewer3D
  sceneRef: React.MutableRefObject<THREE.Scene | null>;
  keyLightRef: React.MutableRefObject<DirectionalLight | null>;
  fillLightRef: React.MutableRefObject<DirectionalLight | null>;
  backLightRef: React.MutableRefObject<DirectionalLight | null>;
  ambientLightRef: React.MutableRefObject<AmbientLight | null>;

  onResetCamera: React.MutableRefObject<(() => void) | null>;
  onSwitchPlate: React.MutableRefObject<((idx: number) => void) | null>;
  onLoadPlates: React.MutableRefObject<((plates: PlateData[]) => void) | null>;
}

const AppContext = createContext<AppContextType | null>(null);

/* ---- LocalStorage persistence helpers ---- */
const SETTINGS_KEY = "3mf-viewer-settings";
function loadSaved<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    if (saved && typeof saved === "object" && saved[key] && typeof saved[key] === "object") {
      return { ...(fallback as object), ...(saved[key] as object) } as T;
    }
  } catch {
    /* corrupted storage -> fallback */
  }
  return fallback;
}
function persistSettings(patch: Record<string, unknown>) {
  try {
    const prev = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...prev, ...patch }));
  } catch {
    /* ignore quota / serialization errors */
  }
}
const DEFAULT_SLICE_PARAMS: SliceParams = {
  machine: "Creality SPARKX i7 0.4 nozzle",
  process: "0.20mm Standard @Creality SPARKX i7 0.4 nozzle",
  filament: "Generic PLA @SPARKX i7-all",
};

function asFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function normalizeModelInfo(raw: unknown): SafeModelInfo | null {
  if (!raw || typeof raw !== "object") return null;
  const info = raw as Record<string, unknown>;
  const sizeX = asFiniteNumber(info.sizeX);
  const sizeY = asFiniteNumber(info.sizeY);
  const sizeZ = asFiniteNumber(info.sizeZ);
  if (sizeX === null || sizeY === null || sizeZ === null) return null;

  return {
    sizeX,
    sizeY,
    sizeZ,
    facets: asFiniteNumber(info.facets) ?? 0,
    manifold: Boolean(info.manifold),
    volume: asFiniteNumber(info.volume) ?? 0,
  };
}

function deriveModelInfoFromPlates(plates: PlateData[]): SafeModelInfo | null {
  const totalBox = new THREE.Box3();
  let hasGeometry = false;

  for (const plate of plates) {
    if (!plate.group) continue;
    const box = new THREE.Box3().setFromObject(plate.group);
    if (box.isEmpty()) continue;
    if (!hasGeometry) {
      totalBox.copy(box);
      hasGeometry = true;
    } else {
      totalBox.union(box);
    }
  }

  if (!hasGeometry) return null;

  const size = totalBox.getSize(new THREE.Vector3());
  return {
    sizeX: size.x,
    sizeY: size.z,
    sizeZ: size.y,
    facets: 0,
    manifold: false,
    volume: 0,
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [plates, setPlates] = useState<PlateData[]>([]);
  const platesRef = useRef<PlateData[]>([]);
  useEffect(() => {
    platesRef.current = plates;
  }, [plates]);
  const [currentPlate, setCurrentPlate] = useState(0);
  const [filamentColors, setFilamentColors] = useState<string[]>(["#d4a056"]);
  // Bed dims default to SPARKX i7 (260x260x255); synced from machine profile below
  const [bedWidth, setBedWidth] = useState(260);
  const [bedDepth, setBedDepth] = useState(260);
  const [printableHeight, setPrintableHeight] = useState(255);
  const [theme, setTheme] = useState<Theme>("dark");
  const [showBed, setShowBed] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [lightValues, setLightValues] = useState(LIGHT_DEFAULTS);
  const [currentFile, setCurrentFile] = useState<File | null>(null);
  const [sliceProgress, setSliceProgress] = useState("");
  const [slicePercent, setSlicePercent] = useState(0);
  const [sliceError, setSliceError] = useState<string | null>(null);
  const [sliceResultUrl, setSliceResultUrl] = useState<string | null>(null);
  const [project3mfUrl, setProject3mfUrl] = useState<string | null>(null);
  const [gcodeList, setGcodeList] = useState<{ name: string; size: number; base64: string }[] | null>(null);
  const [modelInfo, setModelInfo] = useState<{ sizeX: number; sizeY: number; sizeZ: number; facets: number; manifold: boolean; volume: number } | null>(null);
  const [sliceEnabled, setSliceEnabled] = useState(false);

  // G-code preview state
  const [viewMode, setViewMode] = useState<"model" | "gcode">("model");
  const [gcodePreview, setGcodePreview] = useState<ParsedGCode | null>(null);
  const [gcodeLayerIndex, setGcodeLayerIndex] = useState(-1); // -1 = show all
  const [gcodeVisibleTypes, setGcodeVisibleTypes] = useState<Set<string>>(new Set());

  // Profile state
  const [profiles, setProfiles] = useState<ProfilesData | null>(null);
  const [sliceParams, setSliceParams] = useState<SliceParams>(DEFAULT_SLICE_PARAMS);
  const [support, setSupportState] = useState<SupportSettings>(DEFAULT_SUPPORT);
  const [strength, setStrengthState] = useState<StrengthSettings>(DEFAULT_STRENGTH);
  const [quality, setQualityState] = useState<QualitySettings>(DEFAULT_QUALITY);
  // Per-plate layouts: user transform + object instances (3MF-space matrices)
  const [plateLayouts, setPlateLayouts] = useState<Record<number, PlateLayout>>({});
  // Original build transform per 3MF object id
  const originalBuildRef = useRef<Map<number, number[]>>(new Map());

  // Undo / redo stacks (snapshots of plateLayouts)
  const [undoStack, setUndoStack] = useState<Record<number, PlateLayout>[]>([]);
  const [redoStack, setRedoStack] = useState<Record<number, PlateLayout>[]>([]);
  const undoStackRef = useRef<Record<number, PlateLayout>[]>([]);
  const redoStackRef = useRef<Record<number, PlateLayout>[]>([]);
  const layoutRef = useRef<Record<number, PlateLayout>>({});
  useEffect(() => {
    layoutRef.current = plateLayouts;
  }, [plateLayouts]);

  // Restore client-only persisted settings after mount to keep SSR/CSR initial HTML consistent.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedTheme = localStorage.getItem("3mf-viewer-theme") as Theme | null;
    if (savedTheme === "dark" || savedTheme === "light") {
      setTheme(savedTheme);
    }
    setSliceParams(loadSaved("sliceParams", DEFAULT_SLICE_PARAMS));
    setSupportState(loadSaved("support", DEFAULT_SUPPORT));
    setStrengthState(loadSaved("strength", DEFAULT_STRENGTH));
    setQualityState(loadSaved("quality", DEFAULT_QUALITY));
  }, []);

  // Persist process settings on change (refresh-safe)
  useEffect(() => {
    persistSettings({ sliceParams, support, strength, quality });
  }, [sliceParams, support, strength, quality]);

  // scene refs
  const sceneRef = useRef<THREE.Scene | null>(null);
  const keyLightRef = useRef<DirectionalLight | null>(null);
  const fillLightRef = useRef<DirectionalLight | null>(null);
  const backLightRef = useRef<DirectionalLight | null>(null);
  const ambientLightRef = useRef<AmbientLight | null>(null);
  const onResetCamera = useRef<(() => void) | null>(null);
  const onSwitchPlate = useRef<((idx: number) => void) | null>(null);
  const onLoadPlates = useRef<((plates: PlateData[]) => void) | null>(null);

  // Load profiles on mount
  useEffect(() => {
    fetch("/api/profiles")
      .then((r) => r.json())
      .then((data: ProfilesData) => {
        setProfiles(data);
      })
      .catch(() => {
        /* server may not be running */
      });
  }, []);

  // Currently selected machine profile
  const selectedMachine = profiles
    ? profiles.machines.find((m) => m.name === sliceParams.machine) || null
    : null;

  // When the selected machine changes: sync bed dimensions and auto-fill
  // the machine's default process/filament (like OrcaSlicer does).
  useEffect(() => {
    if (!selectedMachine || !profiles) return;

    setBedWidth(selectedMachine.bed_width || 256);
    setBedDepth(selectedMachine.bed_depth || 256);
    setPrintableHeight(selectedMachine.printable_height || 250);

    setSliceParams((prev) => {
      const next = { ...prev };
      const compatProcesses = profiles.processes
        .filter((p) => p.compatible_printers.includes(prev.machine))
        .map((p) => p.name);
      const compatFilaments = profiles.filaments
        .filter((f) => f.compatible_printers.includes(prev.machine))
        .map((f) => f.name);

      // Auto-fill default process if current one is incompatible/empty
      if (!prev.process || !compatProcesses.includes(prev.process)) {
        const def = selectedMachine.default_print_profile;
        next.process =
          def && compatProcesses.includes(def) ? def : compatProcesses[0] || "";
      }
      // Auto-fill default filament if current one is incompatible/empty
      if (!prev.filament || !compatFilaments.includes(prev.filament)) {
        const defF = selectedMachine.default_filament_profile.find((f) =>
          compatFilaments.includes(f)
        );
        next.filament = defF || compatFilaments[0] || "";
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMachine?.name, profiles]);

  // Persist theme
  const handleSetTheme = useCallback((t: Theme) => {
    setTheme(t);
    localStorage.setItem("3mf-viewer-theme", t);
  }, []);

  const toggleBed = useCallback(() => setShowBed((p) => !p), []);
  const toggleGrid = useCallback(() => setShowGrid((p) => !p), []);
  const toggleAutoRotate = useCallback(() => setAutoRotate((p) => !p), []);

  const updateLight = useCallback(
    (key: keyof typeof LIGHT_DEFAULTS, val: number) => {
      setLightValues((prev) => ({ ...prev, [key]: val }));
      const light =
        key === "ambient"
          ? ambientLightRef.current
          : key === "key"
            ? keyLightRef.current
            : key === "fill"
              ? fillLightRef.current
              : backLightRef.current;
      if (light) light.intensity = val;
    },
    []
  );

  const resetLight = useCallback(() => {
    setLightValues(LIGHT_DEFAULTS);
    if (ambientLightRef.current) ambientLightRef.current.intensity = LIGHT_DEFAULTS.ambient;
    if (keyLightRef.current) keyLightRef.current.intensity = LIGHT_DEFAULTS.key;
    if (fillLightRef.current) fillLightRef.current.intensity = LIGHT_DEFAULTS.fill;
    if (backLightRef.current) backLightRef.current.intensity = LIGHT_DEFAULTS.back;
  }, []);

  const switchPlate = useCallback((idx: number) => {
    setCurrentPlate(idx);
    onSwitchPlate.current?.(idx);
  }, []);

  const resetCamera = useCallback(() => {
    onResetCamera.current?.();
  }, []);

  const setSliceParam = useCallback(
    (key: keyof SliceParams, val: string) => {
      setSliceParams((prev) => {
        const next = { ...prev, [key]: val };
        // When changing machine, reset process and filament
        if (key === "machine") {
          next.process = "";
          next.filament = "";
        }
        return next;
      });
    },
    []
  );

  const setSupport = useCallback((patch: Partial<SupportSettings>) => {
    setSupportState((prev) => ({ ...prev, ...patch }));
  }, []);

  const setStrength = useCallback((patch: Partial<StrengthSettings>) => {
    setStrengthState((prev) => ({ ...prev, ...patch }));
  }, []);

  const setQuality = useCallback((patch: Partial<QualitySettings>) => {
    setQualityState((prev) => ({ ...prev, ...patch }));
  }, []);

  /* ---- Process presets ---- */
  const [presets, setPresets] = useState<Record<string, unknown>>({});
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      setPresets(JSON.parse(localStorage.getItem("3mf-viewer-presets") || "{}"));
    } catch {
      setPresets({});
    }
  }, []);
  const persistPresets = (p: Record<string, unknown>) => {
    if (typeof window === "undefined") return;
    localStorage.setItem("3mf-viewer-presets", JSON.stringify(p));
    setPresets(p);
  };
  const savePreset = useCallback((name: string) => {
    const key = name.trim();
    if (!key) return;
    setPresets((prev) => {
      const next = {
        ...prev,
        [key]: { quality, strength, support, machine: sliceParams.machine, process: sliceParams.process, filament: sliceParams.filament, createdAt: Date.now() },
      };
      localStorage.setItem("3mf-viewer-presets", JSON.stringify(next));
      return next;
    });
  }, [quality, strength, support, sliceParams]);
  const loadPreset = useCallback((name: string) => {
    setPresets((prev) => {
      const p = prev[name] as {
        quality?: QualitySettings; strength?: StrengthSettings; support?: SupportSettings;
        machine?: string; process?: string; filament?: string;
      } | undefined;
      if (p) {
        if (p.quality) setQualityState(p.quality);
        if (p.strength) setStrengthState(p.strength);
        if (p.support) setSupportState(p.support);
        setSliceParams((s) => ({
          machine: p.machine || s.machine,
          process: p.process || s.process,
          filament: p.filament || s.filament,
        }));
      }
      return prev;
    });
  }, []);
  const deletePreset = useCallback((name: string) => {
    setPresets((prev) => {
      const next = { ...prev };
      delete next[name];
      localStorage.setItem("3mf-viewer-presets", JSON.stringify(next));
      return next;
    });
  }, []);
  const exportPreset = useCallback((name: string) => {
    setPresets((prev) => {
      const p = prev[name];
      if (!p) return prev;
      const blob = new Blob([JSON.stringify(p, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name.replace(/[^\w\u4e00-\u9fa5-]+/g, "_") + "_preset.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      return prev;
    });
  }, []);
  const importPreset = useCallback((jsonText: string): boolean => {
    try {
      const data = JSON.parse(jsonText);
      if (!data || typeof data !== "object") return false;
      // merge into presets under a generated name if no name embedded
      const name =
        (data as { name?: string }).name ||
        `导入预设 ${new Date().toLocaleTimeString()}`;
      setPresets((prev) => {
        const next = { ...prev, [name]: data };
        localStorage.setItem("3mf-viewer-presets", JSON.stringify(next));
        return next;
      });
      // apply immediately
      loadPreset(name);
      return true;
    } catch {
      return false;
    }
  }, [loadPreset]);

  /* ---- Model layout operations (3MF-space matrices) ---- */

  /** Commit a new layout snapshot, pushing the previous one onto the undo stack. */
  const commitLayout = useCallback((next: Record<number, PlateLayout>) => {
    const prev = layoutRef.current;
    if (prev === next || JSON.stringify(prev) === JSON.stringify(next)) return;
    undoStackRef.current = [...undoStackRef.current.slice(-49), prev];
    redoStackRef.current = [];
    layoutRef.current = next;
    setUndoStack(undoStackRef.current);
    setRedoStack([]);
    setPlateLayouts(next);
  }, []);

  const undo = useCallback(() => {
    const u = undoStackRef.current;
    if (u.length === 0) return;
    const snapshot = u[u.length - 1];
    undoStackRef.current = u.slice(0, -1);
    redoStackRef.current = [...redoStackRef.current, layoutRef.current];
    layoutRef.current = snapshot;
    setUndoStack(undoStackRef.current);
    setRedoStack(redoStackRef.current);
    setPlateLayouts(snapshot);
  }, []);

  const redo = useCallback(() => {
    const r = redoStackRef.current;
    if (r.length === 0) return;
    const snapshot = r[r.length - 1];
    redoStackRef.current = r.slice(0, -1);
    undoStackRef.current = [...undoStackRef.current, layoutRef.current];
    layoutRef.current = snapshot;
    setRedoStack(redoStackRef.current);
    setUndoStack(undoStackRef.current);
    setPlateLayouts(snapshot);
  }, []);

  // Global undo/redo shortcuts (Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z, Cmd/Ctrl+Y).
  // Skip when focus is inside a text input / select — don't hijack typing undo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.closest("input, textarea, select") || target.isContentEditable)
      ) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (k === "y") {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  const setPlateUserMatrix = useCallback((plateIdx: number, matrix12: number[]) => {
    const cur = layoutRef.current[plateIdx];
    if (!cur) return;
    commitLayout({
      ...layoutRef.current,
      [plateIdx]: { ...cur, userMatrix: matrix12 },
    });
  }, [commitLayout]);

  const mirrorPlate = useCallback((plateIdx: number) => {
    const cur = layoutRef.current[plateIdx];
    if (!cur || cur.instances.length === 0) return;
    // Mirror about the first instance's geometry center (3MF X coordinate)
    const c = computeInstanceCenter(plateIdx, cur);
    const m = mirrorX12(c.x);
    commitLayout({
      ...layoutRef.current,
      [plateIdx]: { ...cur, userMatrix: multiply12(m, cur.userMatrix) },
    });
  }, [commitLayout]);

  const resetPlate = useCallback((plateIdx: number) => {
    const cur = layoutRef.current[plateIdx];
    if (!cur) return;
    // Rebuild instances from original build transforms
    const instances = cur.instances.map((inst) => ({
      objId: inst.objId,
      matrix: originalBuildRef.current.get(inst.objId) || identity12(),
    }));
    commitLayout({
      ...layoutRef.current,
      [plateIdx]: { userMatrix: identity12(), instances },
    });
  }, [commitLayout]);

  const addArray = useCallback(
    (plateIdx: number, nx: number, ny: number, dx: number, dy: number) => {
      const cur = layoutRef.current[plateIdx];
      if (!cur || cur.instances.length === 0) return;
      const base = cur.instances[0].matrix; // base placement of first object
      const objIds = cur.instances.map((i) => i.objId);
      const instances: ObjectInstance[] = [];
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < ny; j++) {
          const off = translation12(i * dx, j * dy, 0);
          for (const objId of objIds) {
            const b = originalBuildRef.current.get(objId) || base;
            instances.push({ objId, matrix: multiply12(off, b) });
          }
        }
      }
      commitLayout({
        ...layoutRef.current,
        [plateIdx]: { ...cur, instances },
      });
    },
    [commitLayout]
  );

  const autoArrange = useCallback((plateIdx: number) => {
    const cur = layoutRef.current[plateIdx];
    if (!cur || cur.instances.length === 0) return;
    // Footprint (3MF X/Y size) of each object from the plate group meshes
    const footprints = computeFootprints(plateIdx, cur);
    const W = Math.max(1, bedWidth);
    const D = Math.max(1, bedDepth);
    // Shelf packing: rows along X (printable 0..W), shelf height = max Y in row
    const placed: { x: number; y: number }[] = [];
    let sx = 0,
      sy = 0,
      rowH = 0;
    for (let k = 0; k < cur.instances.length; k++) {
      const inst = cur.instances[k];
      const fp = footprints[k] || { w: 20, d: 20 };
      if (sx + fp.w > W) {
        sx = 0;
        sy += rowH;
        rowH = 0;
      }
      if (sy + fp.d > D) {
        // overflow — just stack anyway
        sy = 0;
      }
      placed.push({ x: sx, y: sy });
      sx += fp.w;
      rowH = Math.max(rowH, fp.d);
    }
    const instances = cur.instances.map((inst, k) => {
      const b = originalBuildRef.current.get(inst.objId) || inst.matrix;
      const p = placed[k];
      return { objId: inst.objId, matrix: multiply12(translation12(p.x, p.y, 0), b) };
    });
    commitLayout({ ...layoutRef.current, [plateIdx]: { ...cur, instances } });
  }, [bedWidth, bedDepth, commitLayout]);

  /* ---- Multi-plate management ---- */

  const createPlate = useCallback(() => {
    const existing = Object.keys(layoutRef.current).map(Number);
    const nextIndex = (existing.length ? Math.max(...existing) : 0) + 1;
    const group = new THREE.Group();
    group.name = `Plate_${nextIndex}`;
    const newPlate: PlateData = { index: nextIndex, objectIds: [], group };
    const nextPlates = [...platesRef.current, newPlate];
    platesRef.current = nextPlates;
    setPlates(nextPlates);
    commitLayout({
      ...layoutRef.current,
      [nextIndex]: { userMatrix: identity12(), instances: [] },
    });
    const idx = nextPlates.length - 1;
    setCurrentPlate(idx);
    onSwitchPlate.current?.(idx);
  }, [commitLayout]);

  const deletePlate = useCallback((plateIdx: number) => {
    const layout = layoutRef.current[plateIdx];
    if (!layout || layout.instances.length > 0) return; // only empty plates
    const next = { ...layoutRef.current };
    delete next[plateIdx];
    commitLayout(next);
    const nextPlates = platesRef.current.filter((p) => p.index !== plateIdx);
    platesRef.current = nextPlates;
    setPlates(nextPlates);
    setCurrentPlate((c) => {
      if (!nextPlates[c] || nextPlates[c].index === plateIdx) return 0;
      return c;
    });
  }, [commitLayout]);

  const moveObject = useCallback(
    (plateIdx: number, objId: number, targetIdx: number) => {
      if (plateIdx === targetIdx) return;
      const cur = layoutRef.current;
      const src = cur[plateIdx];
      const dst = cur[targetIdx];
      if (!src || !dst) return;
      const moving = src.instances.filter((i) => i.objId === objId);
      if (moving.length === 0) return;
      commitLayout({
        ...cur,
        [plateIdx]: { ...src, instances: src.instances.filter((i) => i.objId !== objId) },
        [targetIdx]: { ...dst, instances: [...dst.instances, ...moving] },
      });
      // Sync plate objectIds + move the object subgroup to the target plate group
      const srcPlate = platesRef.current.find((p) => p.index === plateIdx);
      const dstPlate = platesRef.current.find((p) => p.index === targetIdx);
      const child = srcPlate?.group?.children.find((c) => c.name === `object_${objId}`);
      if (child && srcPlate?.group && dstPlate?.group) {
        srcPlate.group.remove(child);
        dstPlate.group.add(child);
      }
      const nextPlates = platesRef.current.map((p) => {
        if (p.index === plateIdx)
          return { ...p, objectIds: p.objectIds.filter((o) => o !== objId) };
        if (p.index === targetIdx && !p.objectIds.includes(objId))
          return { ...p, objectIds: [...p.objectIds, objId] };
        return p;
      });
      platesRef.current = nextPlates;
      setPlates(nextPlates);
    },
    [commitLayout]
  );

    const getOriginalBuildMatrix = useCallback((objId: number) => {
      return originalBuildRef.current.get(objId) || null;
    }, []);

  function computeInstanceCenter(
    plateIdx: number,
    layout: PlateLayout
  ): { x: number } {
    // Use the rendered plate group bbox center (three space), conjugated to 3MF
    const plate = platesRef.current.find((p) => p.index === plateIdx);
    if (plate?.group) {
      const bbox = new THREE.Box3().setFromObject(plate.group);
      if (!bbox.isEmpty()) {
        const center = bbox.getCenter(new THREE.Vector3());
        const t = new THREE.Matrix4().makeTranslation(center.x, center.y, center.z);
        const c3mf = threeTo3mf(t);
        return { x: c3mf[3] };
      }
    }
    return { x: 0 };
  }

  function computeFootprints(
    plateIdx: number,
    layout: PlateLayout
  ): { w: number; d: number }[] {
    const plate = platesRef.current.find((p) => p.index === plateIdx);
    if (plate?.group) {
      const bbox = new THREE.Box3().setFromObject(plate.group);
      if (!bbox.isEmpty()) {
        const size = bbox.getSize(new THREE.Vector3());
        // three (x, y, z) -> 3MF (x, y=z, z=-y); footprint is 3MF X/Y
        return layout.instances.map(() => ({ w: size.x, d: size.z }));
      }
    }
    return layout.instances.map(() => ({ w: 20, d: 20 }));
  }

  const toggleGcodeType = useCallback((type: string) => {
    setGcodeVisibleTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) {
        next.delete(type);
      } else {
        next.add(type);
      }
      return next;
    });
  }, []);

  // ---- Load 3MF file (STL/OBJ/STEP are converted server-side first) ----
  const loadFile = useCallback(async (file: File) => {
    setCurrentFile(file);
    setSliceEnabled(true);
    setSliceResultUrl(null);
    setSliceError(null);
    setGcodePreview(null);
    setViewMode("model");
    setProject3mfUrl(null);
    setGcodeList(null);
    setModelInfo(null);

    // Convert non-3MF formats to 3MF via OrcaSlicer CLI
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    let targetFile = file;
    if (ext !== "3mf") {
      setSliceProgress("转换模型格式…");
      const fd = new FormData();
      fd.append("file", file);
      const resp = await fetch("/api/convert", { method: "POST", body: fd });
      if (!resp.ok) {
        const e = await resp.json().catch(() => ({ error: "格式转换失败" }));
        throw new Error(e.error || "格式转换失败");
      }
      const blob = await resp.blob();
      targetFile = new File(
        [blob],
        file.name.replace(/\.[^.]+$/, "") + ".3mf",
        { type: "application/vnd.ms-package.3dmanufacturing-3dmodel+xml" }
      );
    }

    // Model pre-flight info (works for original file too)
      let nextModelInfo: SafeModelInfo | null = null;
      try {
      const fd2 = new FormData();
      fd2.append("file", file);
      const infoResp = await fetch("/api/model-info", { method: "POST", body: fd2 });
      if (infoResp.ok) {
        const info = await infoResp.json();
          nextModelInfo = info.success ? normalizeModelInfo(info) : null;
      }
    } catch {
      /* info is optional */
    }

    const buf = await targetFile.arrayBuffer();
    const zip = await JSZip.loadAsync(buf);
    const fileCache = new Map<string, string>();

    for (const [path, entry] of Object.entries(zip.files)) {
      if (entry.dir) continue;
      const ext = path.split(".").pop()?.toLowerCase();
      if (["model", "xml", "config", "json", "txt"].includes(ext || "")) {
        const text = await entry.async("string");
        fileCache.set(path, text);
        const norm = normalizePath(path);
        if (norm !== path) fileCache.set(norm, text);
      }
    }

    const configText = fileCache.get("Metadata/model_settings.config");
    if (!configText) throw new Error("model_settings.config 不存在");

    const projText = fileCache.get("Metadata/project_settings.config") || "{}";
    const colors = parseFilamentColors(projText);
    setFilamentColors(colors);
      const projectGeometry = parseProjectMachineGeometry(projText);
      if (projectGeometry) {
        setBedWidth(projectGeometry.bedWidth);
        setBedDepth(projectGeometry.bedDepth);
        if (projectGeometry.printableHeight && projectGeometry.printableHeight > 0) {
          setPrintableHeight(projectGeometry.printableHeight);
        }
      }

    // Try to parse machine/process/filament from project settings.
    // Only override the defaults when the 3MF values actually exist in loaded profiles.
    try {
      const proj = JSON.parse(projText);
      const detectedMachine = proj.machine_name || proj.printer_model;
      if (detectedMachine && profiles) {
        const machineNames = new Set(profiles.machines.map((m) => m.name));
        const processNames = new Set(profiles.processes.map((p) => p.name));
        const filamentNames = new Set(profiles.filaments.map((f) => f.name));
        if (machineNames.has(detectedMachine)) {
          setSliceParams((prev) => ({
            ...prev,
            machine: detectedMachine,
            process: proj.print_profile && processNames.has(proj.print_profile)
              ? proj.print_profile
              : prev.process,
            filament: proj.filament_name && filamentNames.has(proj.filament_name)
              ? proj.filament_name
              : prev.filament,
          }));
        }
      }
    } catch {
      /* ignore parse errors */
    }

    const objectPartsMap = parseObjectParts(configText);

    const platesDef = parsePlatesFromConfig(configText);
    if (platesDef.length === 0) throw new Error("未找到盘定义");
    console.log("[3mf] 盘定义:", platesDef);

    const modelText = fileCache.get("3D/3dmodel.model");
    if (!modelText) throw new Error("3dmodel.model 不存在");

    const { resourceMap, buildTransforms } = parse3dmodel(modelText);
      console.log("[3mf] resourceMap:", [...resourceMap.keys()], "buildTransforms:", [...buildTransforms.keys()]);

      // Build plate groups from original global build coordinates.
      const newPlates: PlateData[] = [];

    for (const pDef of platesDef) {
      const group = new THREE.Group();
      group.name = `Plate_${pDef.index}`;

      for (const objId of pDef.objectIds) {
          const buildM = buildTransforms.get(objId);
          if (!buildM) {
            console.warn(`[3mf] 盘 ${pDef.index} 中的对象 ${objId} 没有 build transform`);
          continue;
        }

          const objGroup = resolveObjectToGroup(objId, buildM, resourceMap, fileCache, objectPartsMap, colors);
        group.add(objGroup);
      }

        // 3MF Z-up -> Three.js Y-up
        group.rotation.x = -Math.PI / 2;
        group.updateMatrixWorld(true);

        // Snap to bed
        const bbox = new THREE.Box3().setFromObject(group);
        if (!bbox.isEmpty()) {
          const minY = bbox.min.y;
          if (Math.abs(minY) > 0.001) {
            group.position.y -= minY;
            group.updateMatrixWorld(true);
          }
        }

        const pbbox = new THREE.Box3().setFromObject(group);
        const pcenter = pbbox.getCenter(new THREE.Vector3());
        const psize = pbbox.getSize(new THREE.Vector3());
        console.log(
          `[3mf] 盘 ${pDef.index}: center(${pcenter.x.toFixed(1)}, ${pcenter.z.toFixed(1)}) 尺寸(${psize.x.toFixed(1)}, ${psize.y.toFixed(1)}, ${psize.z.toFixed(1)})`
        );

        newPlates.push({
          index: pDef.index,
          objectIds: pDef.objectIds,
          group,
          bedCenterX: pcenter.x,
          bedCenterZ: pcenter.z,
          bedSize: Math.max(bedWidth, bedDepth, psize.x * 1.15, psize.z * 1.15),
        });
    }

      setModelInfo(nextModelInfo || deriveModelInfoFromPlates(newPlates));

    setPlates(newPlates);
    onLoadPlates.current?.(newPlates);
    setCurrentPlate(0);

      // Initialize per-plate layouts + original build transforms
      const buildMap = new Map<number, number[]>();
      for (const [objId, buildM] of buildTransforms.entries()) {
        buildMap.set(objId, mat4To12(buildM));
      }
    originalBuildRef.current = buildMap;
    const layouts: Record<number, PlateLayout> = {};
    for (const pDef of platesDef) {
      layouts[pDef.index] = {
        userMatrix: identity12(),
        instances: pDef.objectIds.map((objId) => ({
          objId,
          matrix: buildMap.get(objId) || identity12(),
        })),
      };
    }
    layoutRef.current = layouts;
    undoStackRef.current = [];
    redoStackRef.current = [];
    setUndoStack([]);
    setRedoStack([]);
    setPlateLayouts(layouts);
  }, []);

  // ---- Slice ----
  const doSlice = useCallback(async () => {
    if (!currentFile) return;
    if (!sliceParams.machine || !sliceParams.process || !sliceParams.filament) {
      setSliceError("请先选择机型、工艺和耗材");
      return;
    }

    setSliceError(null);
    setSlicePercent(10);
    setSliceProgress("上传文件…");

    try {
      const formData = new FormData();
      formData.append("file", currentFile);
      formData.append("machine", sliceParams.machine);
      formData.append("process", sliceParams.process);
      formData.append("filament", sliceParams.filament);
      // Support settings (OrcaSlicer process config keys)
      formData.append("support_enable", support.enabled ? "1" : "0");
      formData.append("support_type", support.type);
      formData.append("support_threshold_angle", String(support.thresholdAngle));
      formData.append("support_threshold_overlap", support.thresholdOverlap);
      formData.append("support_on_build_plate_only", support.onBuildPlateOnly ? "1" : "0");
      // Strength settings (OrcaSlicer process config keys)
      formData.append("strength_wall_loops", String(strength.wallLoops));
      formData.append("strength_top_shell_layers", String(strength.topShellLayers));
      formData.append("strength_top_shell_thickness", String(strength.topShellThickness));
      if (strength.topShellDensity !== null)
        formData.append("strength_top_shell_density", String(strength.topShellDensity));
      formData.append("strength_top_surface_pattern", strength.topSurfacePattern);
      formData.append("strength_bottom_shell_layers", String(strength.bottomShellLayers));
      formData.append("strength_bottom_shell_thickness", String(strength.bottomShellThickness));
      if (strength.bottomShellDensity !== null)
        formData.append("strength_bottom_shell_density", String(strength.bottomShellDensity));
      formData.append("strength_bottom_surface_pattern", strength.bottomSurfacePattern);
      formData.append("strength_sparse_infill_density", strength.sparseInfillDensity);
      formData.append("strength_infill_every_layers", String(strength.infillEveryLayers));
      formData.append("strength_sparse_infill_pattern", strength.sparseInfillPattern);
      formData.append("strength_internal_solid_infill_pattern", strength.internalSolidInfillPattern);
      // Quality settings (OrcaSlicer process + filament keys)
      formData.append("quality_layer_height", String(quality.layerHeight));
      formData.append("quality_initial_layer_height", String(quality.initialLayerHeight));
      formData.append("quality_line_width", String(quality.lineWidth));
      formData.append("quality_outer_wall_line_width", String(quality.outerWallLineWidth));
      formData.append("quality_inner_wall_line_width", String(quality.innerWallLineWidth));
      formData.append("quality_top_surface_line_width", String(quality.topSurfaceLineWidth));
      formData.append("quality_infill_line_width", String(quality.infillLineWidth));
      formData.append("quality_print_speed", String(quality.printSpeed));
      formData.append("quality_outer_wall_speed", String(quality.outerWallSpeed));
      formData.append("quality_inner_wall_speed", String(quality.innerWallSpeed));
      formData.append("quality_top_surface_speed", String(quality.topSurfaceSpeed));
      formData.append("quality_infill_speed", String(quality.infillSpeed));
      formData.append("quality_travel_speed", String(quality.travelSpeed));
      formData.append("quality_bed_temperature", String(quality.bedTemperature));
      formData.append("quality_nozzle_temperature", String(quality.nozzleTemperature));
      // Model layout: final per-instance matrices (3MF space).
      // Skip empty plates — OrcaSlicer CLI can't slice an empty build plate.
      const layoutPayload: Record<number, { objId: number; matrix: number[] }[]> = {};
      for (const [pidx, layout] of Object.entries(plateLayouts)) {
        if (layout.instances.length === 0) continue;
        layoutPayload[Number(pidx)] = layout.instances.map((inst) => ({
          objId: inst.objId,
          matrix: multiply12(layout.userMatrix, inst.matrix),
        }));
      }
      formData.append("transforms", JSON.stringify(layoutPayload));

      setSlicePercent(25);
      setSliceProgress("切片中…");

      const resp = await fetch("/api/slice", { method: "POST", body: formData });

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ error: `HTTP ${resp.status}` }));
        const msg = err.details ? `${err.error}\n\n${err.details}` : (err.error || `服务器错误 ${resp.status}`);
        throw new Error(msg);
      }

      const data = await resp.json();

      if (!data.success || !data.gcodeBase64) {
        throw new Error(data.error || "切片失败");
      }

      setSlicePercent(90);
      setSliceProgress("解析预览数据…");

      // Store g-code preview data
      if (data.preview) {
        setGcodePreview(data.preview);
        // Initialize visible types (all except travel)
        const allTypes = (data.preview.allTypes || []) as string[];
        const visibleTypes = new Set<string>(allTypes.filter((t) => t !== "TRAVEL"));
        setGcodeVisibleTypes(visibleTypes);
        setGcodeLayerIndex(-1); // show all by default
      }

      // Create blob URL for download
      const binaryStr = atob(data.gcodeBase64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: "application/octet-stream" });
      if (sliceResultUrl) URL.revokeObjectURL(sliceResultUrl);
      const url = URL.createObjectURL(blob);
      setSliceResultUrl(url);

      // Project 3MF (with g-code) download URL
      if (data.project3mfBase64) {
        const pBin = atob(data.project3mfBase64);
        const pBytes = new Uint8Array(pBin.length);
        for (let i = 0; i < pBin.length; i++) pBytes[i] = pBin.charCodeAt(i);
        if (project3mfUrl) URL.revokeObjectURL(project3mfUrl);
        setProject3mfUrl(URL.createObjectURL(new Blob([pBytes], { type: "application/vnd.ms-package.3dmanufacturing-3dmodel+xml" })));
      }
      // Multi-plate g-code list
      setGcodeList(data.gcodeList || null);

      setSlicePercent(100);
      const layerInfo = data.preview
        ? ` (${data.preview.totalLayers} 层)`
        : "";
      setSliceProgress(`切片完成！${(data.fileSize / 1024).toFixed(1)} KB${layerInfo}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "切片失败";
      setSliceError(msg);
      setSlicePercent(0);
    }
  }, [currentFile, sliceResultUrl, project3mfUrl, sliceParams, support, strength, quality, plateLayouts]);

  const downloadGcode = useCallback(() => {
    if (!sliceResultUrl || !currentFile) return;
    const a = document.createElement("a");
    a.href = sliceResultUrl;
    a.download = currentFile.name.replace(/\.(3mf|stl|obj|step|stp)$/i, ".gcode");
    a.click();
  }, [sliceResultUrl, currentFile]);

  const downloadProject3mf = useCallback(() => {
    if (!project3mfUrl || !currentFile) return;
    const a = document.createElement("a");
    a.href = project3mfUrl;
    a.download = currentFile.name.replace(/\.(3mf|stl|obj|step|stp)$/i, "") + "_project.3mf";
    a.click();
  }, [project3mfUrl, currentFile]);

  const downloadStl = useCallback(async () => {
    if (!currentFile) return;
    const fd = new FormData();
    fd.append("file", currentFile);
    fd.append("format", "stl");
    const resp = await fetch("/api/convert", { method: "POST", body: fd });
    if (!resp.ok) return;
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = currentFile.name.replace(/\.[^.]+$/, "") + ".stl";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }, [currentFile]);

  const downloadAllGcode = useCallback(() => {
    if (!gcodeList || gcodeList.length === 0) return;
    if (gcodeList.length === 1) {
      // single plate: fall back to normal download
      if (sliceResultUrl) {
        const a = document.createElement("a");
        a.href = sliceResultUrl;
        a.download = gcodeList[0].name;
        a.click();
      }
      return;
    }
    void import("jszip").then(({ default: JSZip }) => {
      const zip = new JSZip();
      for (const g of gcodeList) {
        zip.file(g.name, base64ToBytes(g.base64));
      }
      zip.generateAsync({ type: "blob" }).then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = (currentFile?.name.replace(/\.[^.]+$/, "") || "print") + "_gcode.zip";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      });
    });
  }, [gcodeList, sliceResultUrl, currentFile]);

  // Compute compatible processes and filaments
  const compatibleProcesses = profiles && sliceParams.machine
    ? profiles.processes
        .filter((p) => p.compatible_printers.includes(sliceParams.machine))
        .map((p) => p.name)
    : [];

  const compatibleFilaments = profiles && sliceParams.machine
    ? profiles.filaments
        .filter((f) => f.compatible_printers.includes(sliceParams.machine))
        .map((f) => f.name)
    : [];

  const ctx: AppContextType = {
    plates,
    currentPlate,
    filamentColors,
    bedWidth,
    bedDepth,
    printableHeight,
    theme,
    showBed,
    showGrid,
    autoRotate,
    lightValues,
    currentFile,
    sliceEnabled,
    sliceProgress,
    slicePercent,
    sliceError,
    sliceResultUrl,
    project3mfUrl,
    gcodeList,
    modelInfo,
    profiles,
    sliceParams,
    compatibleProcesses,
    compatibleFilaments,
    selectedMachine,
    viewMode,
    gcodePreview,
    gcodeLayerIndex,
    gcodeVisibleTypes,
    setTheme: handleSetTheme,
    toggleBed,
    toggleGrid,
    toggleAutoRotate,
    updateLight,
    resetLight,
    switchPlate,
    loadFile,
    doSlice,
    downloadGcode,
    downloadProject3mf,
    downloadStl,
    downloadAllGcode,
    resetCamera,
    setSliceParam,
    support,
    strength,
    setSupport,
    setStrength,
    quality,
    setQuality,
    presets,
    savePreset,
    loadPreset,
    deletePreset,
    exportPreset,
    importPreset,
    plateLayouts,
    setPlateUserMatrix,
    mirrorPlate,
    resetPlate,
    addArray,
    autoArrange,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    undo,
    redo,
    createPlate,
    deletePlate,
    moveObject,
      getOriginalBuildMatrix,
    setViewMode,
    setGcodeLayerIndex,
    toggleGcodeType,
    sceneRef,
    keyLightRef,
    fillLightRef,
    backLightRef,
    ambientLightRef,
    onResetCamera,
    onSwitchPlate,
    onLoadPlates,
  };

  return <AppContext.Provider value={ctx}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}

/* ---- Helper: resolve a single object's geometry from chain ---- */
function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function resolveObjectToGroup(
  objId: number,
  buildTransform: THREE.Matrix4,
  resourceMap: Map<number, { path: string; objectId: number; transform: THREE.Matrix4 }[]>,
  fileCache: Map<string, string>,
  objectPartsMap: Map<
    number,
    { extruder: number | null; parts: { extruder: number | null; faces: number }[] }
  >,
  filamentColors: string[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = `object_${objId}`;

  const components = resourceMap.get(objId);
  if (!components) {
    console.warn(`[3mf] 对象 ${objId} 在 resourceMap 中不存在`);
    return group;
  }

  const objMeta = objectPartsMap.get(objId) || { extruder: 1, parts: [] };

  components.forEach((comp, compIdx) => {
    const normPath = normalizePath(comp.path);
    const modelText = fileCache.get(normPath);
    if (!modelText) {
      console.warn(`[3mf] 找不到外部模型文件: ${normPath} (原始: ${comp.path})`);
      return;
    }

    const meshes = parseExternalModelMesh(modelText);
    const targetMesh = meshes.find((m) => m.objectId === comp.objectId);
    if (!targetMesh) {
      console.warn(`[3mf] 在 ${normPath} 中找不到 objectId=${comp.objectId} 的网格，可用:`, meshes.map(m => m.objectId));
      return;
    }
    console.log(`[3mf] 对象 ${objId} -> ${normPath} objId=${comp.objectId}: ${targetMesh.vertices.length/3} 顶点, ${targetMesh.triangleCount} 三角形`);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(targetMesh.vertices, 3));
    geo.setIndex(new THREE.BufferAttribute(targetMesh.indices, 1));
    geo.computeVertexNormals();

    const part = objMeta.parts[compIdx];
    const ext = (part && part.extruder) || objMeta.extruder || 1;
    const hex = filamentColors[ext - 1] || "#d4a056";
    const c = hexToRgb(hex);

    const colors = new Float32Array(targetMesh.vertices.length);
    for (let i = 0; i < targetMesh.vertices.length / 3; i++) {
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.02,
      roughness: 0.35,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.objId = objId;
    mesh.userData.subObjId = comp.objectId;
    mesh.userData.extruder = ext;

    mesh.applyMatrix4(comp.transform);
    mesh.applyMatrix4(buildTransform);
    group.add(mesh);
  });

  return group;
}
