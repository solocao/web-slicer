"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  Activity,
  Box,
  ChevronDown,
  ChevronsUpDown,
  ChevronUp,
  Circle,
  Clock3,
  Cpu,
  Download,
  FileUp,
  FolderOpen,
  Layers3,
  Maximize2,
  Move,
  MoreHorizontal,
  Moon,
  Package2,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Ruler,
  Save,
  Sparkles,
  SquareStack,
  Sun,
  Trash2,
  Undo2,
  FlipHorizontal2,
  Grid3X3,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import Viewer3D from "@/components/Viewer3D";
import GCodeOverlay from "@/components/GCodeOverlay";
import StudioRightSidebar from "@/components/StudioRightSidebar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { mat12To4 } from "@/lib/transform";

type PlateObjectSummary = {
  objId: number;
  count: number;
};

const PLATE_TYPES = [
  { value: "pei-textured", label: "PEI 纹理", desc: "哑光质感，强附着" },
  { value: "smooth-pei", label: "PEI 光面", desc: "更平整的首层表面" },
  { value: "engineering", label: "工程板", desc: "适合高温与工程材料" },
] as const;

function platePreviewClass(type: (typeof PLATE_TYPES)[number]["value"]) {
  switch (type) {
    case "smooth-pei":
      return "bg-[linear-gradient(180deg,#d8d0c4_0%,#c8bfaf_100%)]";
    case "engineering":
      return "bg-[linear-gradient(180deg,#7d838d_0%,#666d78_100%)]";
    case "pei-textured":
    default:
      return "bg-[linear-gradient(180deg,#b7b0a4_0%,#9e988b_100%)]";
  }
}

function platePreviewOverlayClass(type: (typeof PLATE_TYPES)[number]["value"]) {
  switch (type) {
    case "smooth-pei":
      return "bg-[radial-gradient(circle_at_30%_28%,rgba(255,255,255,0.22),transparent_38%),linear-gradient(135deg,rgba(255,255,255,0.08),transparent_42%)]";
    case "engineering":
      return "bg-[radial-gradient(circle_at_30%_28%,rgba(255,255,255,0.14),transparent_36%),linear-gradient(135deg,rgba(255,255,255,0.06),transparent_42%)]";
    case "pei-textured":
    default:
      return "bg-[radial-gradient(circle_at_30%_28%,rgba(255,255,255,0.16),transparent_36%),repeating-linear-gradient(135deg,rgba(0,0,0,0.07)_0px,rgba(0,0,0,0.07)_2px,transparent_2px,transparent_7px)]";
  }
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0s";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function formatModelSize(
  modelInfo: { sizeX: number; sizeY: number; sizeZ: number } | null
): string | null {
  if (
    !modelInfo ||
    !Number.isFinite(modelInfo.sizeX) ||
    !Number.isFinite(modelInfo.sizeY) ||
    !Number.isFinite(modelInfo.sizeZ)
  ) {
    return null;
  }
  return `${modelInfo.sizeX.toFixed(0)}×${modelInfo.sizeY.toFixed(0)}×${modelInfo.sizeZ.toFixed(0)}mm`;
}

function renderPlateThumbnail(
  plate: { group: THREE.Group | null; bedCenterX?: number; bedCenterZ?: number; bedSize?: number },
  theme: "dark" | "light"
): string | null {
  if (!plate.group) return null;

  const size = Math.max(plate.bedSize ?? 256, 64);
  const centerX = plate.bedCenterX ?? size / 2;
  const centerZ = plate.bedCenterZ ?? -size / 2;
  const scene = new THREE.Scene();
  const clone = plate.group.clone(true);
  const bounds = new THREE.Box3().setFromObject(clone);
  const hasGeometry = Number.isFinite(bounds.min.x) && !bounds.isEmpty();
  const focus = hasGeometry ? bounds.getCenter(new THREE.Vector3()) : new THREE.Vector3(centerX, 0, centerZ);
  const spanX = hasGeometry ? Math.max(bounds.max.x - bounds.min.x, 1) : size;
  const spanZ = hasGeometry ? Math.max(bounds.max.z - bounds.min.z, 1) : size;
  const dominantSpan = Math.max(spanX, spanZ);
  const framedSize = Math.min(size, Math.max(42, dominantSpan * 1.45));

  const camera = new THREE.OrthographicCamera(
    -framedSize / 2,
    framedSize / 2,
    framedSize / 2,
    -framedSize / 2,
    0.1,
    size * 6
  );
  camera.position.set(focus.x, Math.max(size * 2.2, framedSize * 3), focus.z);
  camera.up.set(0, 0, -1);
  camera.lookAt(focus.x, 0, focus.z);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(96, 96, false);
  renderer.setPixelRatio(1);

  const ambient = new THREE.AmbientLight(0xffffff, 1.05);
  const directional = new THREE.DirectionalLight(0xffffff, 0.5);
  directional.position.set(focus.x + framedSize * 0.35, size * 1.6, focus.z + framedSize * 0.28);
  scene.add(ambient, directional);

  const bedColor = theme === "dark" ? 0x15171b : 0xf4f6f8;
  const gridCenter = theme === "dark" ? 0x4b5563 : 0xc2c8d0;
  const gridSub = theme === "dark" ? 0x272a31 : 0xe2e8f0;

  const bed = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ color: bedColor })
  );
  bed.rotation.x = -Math.PI / 2;
  bed.position.set(centerX, -0.02, centerZ);
  scene.add(bed);

  const grid = new THREE.GridHelper(size, Math.max(Math.round(size / 16), 8), gridCenter, gridSub);
  grid.position.set(centerX, 0.02, centerZ);
  scene.add(grid);

  scene.add(clone);
  renderer.render(scene, camera);
  const dataUrl = renderer.domElement.toDataURL("image/png");
  renderer.dispose();
  return dataUrl;
}

function themeClasses(theme: "dark" | "light") {
  return theme === "dark"
    ? {
        app: "bg-[#0f1115] text-slate-100",
        title: "bg-[#16181d] border-white/10",
        panel: "bg-[#16181d] border-white/10",
        panelAlt: "bg-white/5 border-white/10",
        panelSoft: "bg-white/5",
        hover: "hover:bg-white/10",
        muted: "text-slate-400",
        subtle: "text-slate-500",
        input: "bg-white/5 border-white/10 text-slate-100",
        pill: "bg-white/5 border-white/10 text-slate-200",
        tabActive: "bg-white/10 text-white",
        tabIdle: "text-slate-400 hover:text-white hover:bg-white/5",
        viewerWrap: "bg-[#f1f5f9]",
      }
    : {
        app: "bg-[#f3f5f8] text-[#111827]",
        title: "bg-white border-[#e5e7eb]",
        panel: "bg-white border-[#e5e7eb]",
        panelAlt: "bg-[#f8fafc] border-[#e5e7eb]",
        panelSoft: "bg-[#f8fafc]",
        hover: "hover:bg-gray-100",
        muted: "text-gray-500",
        subtle: "text-gray-400",
        input: "bg-white border-[#e5e7eb] text-gray-800",
        pill: "bg-white border-[#e5e7eb] text-gray-700",
        tabActive: "bg-[#10b981]/10 text-[#10b981]",
        tabIdle: "text-gray-500 hover:text-gray-900 hover:bg-gray-100",
        viewerWrap: "bg-[#f1f5f9]",
      };
}

export default function StudioShell() {
  const ctx = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [buildPlateType, setBuildPlateType] = useState<(typeof PLATE_TYPES)[number]["value"]>("pei-textured");
  const [plateThumbs, setPlateThumbs] = useState<Record<number, string>>({});
  const [activeCenterTool, setActiveCenterTool] = useState<
    "move" | "rotate" | "scale" | "mirror" | "arrange" | "reset" | "array" | "measure"
  >("move");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", ctx.theme);
  }, [ctx.theme]);

  useEffect(() => {
    let cancelled = false;
    const nextThumbs: Record<number, string> = {};

    for (const plate of ctx.plates) {
      const dataUrl = renderPlateThumbnail(plate, ctx.theme);
      if (dataUrl) {
        nextThumbs[plate.index] = dataUrl;
      }
    }

    if (!cancelled) {
      setPlateThumbs(nextThumbs);
    }

    return () => {
      cancelled = true;
    };
  }, [ctx.plates, ctx.theme]);

  const t = themeClasses(ctx.theme);
  const currentPlateData = ctx.plates[ctx.currentPlate] || null;
  const currentPlateIndex = currentPlateData?.index;
  const currentLayout = currentPlateIndex != null ? ctx.plateLayouts[currentPlateIndex] : null;
  const isCurrentPlateEmpty = !currentLayout || currentLayout.instances.length === 0;

  const currentObjects = useMemo<PlateObjectSummary[]>(() => {
    if (!currentLayout) return [];
    const countMap = new Map<number, number>();
    currentLayout.instances.forEach((item) => {
      countMap.set(item.objId, (countMap.get(item.objId) || 0) + 1);
    });
    return [...countMap.entries()].map(([objId, count]) => ({ objId, count }));
  }, [currentLayout]);

  const plateFilamentSwatches = useMemo<Record<number, string[]>>(() => {
    const swatches: Record<number, string[]> = {};

    for (const plate of ctx.plates) {
      const usedColors: string[] = [];
      const seen = new Set<string>();
      if (!plate.group) {
        swatches[plate.index] = usedColors;
        continue;
      }

      plate.group.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        const extruder = Number(node.userData?.extruder);
        const color =
          Number.isFinite(extruder) && extruder > 0
            ? ctx.filamentColors[extruder - 1] || ctx.filamentColors[0] || "#d4a056"
            : null;
        if (!color || seen.has(color)) return;
        seen.add(color);
        usedColors.push(color);
      });

      if (usedColors.length === 0 && (ctx.plateLayouts[plate.index]?.instances.length || 0) > 0) {
        usedColors.push(ctx.filamentColors[0] || "#d4a056");
      }

      swatches[plate.index] = usedColors.slice(0, 6);
    }

    return swatches;
  }, [ctx.filamentColors, ctx.plateLayouts, ctx.plates]);

  const machineGroups = useMemo(() => {
    if (!ctx.profiles) return [];
    const map = new Map<string, { name: string; nozzle: string }[]>();
    for (const m of ctx.profiles.machines) {
      const model = m.printer_model || m.name;
      const nozzle = m.nozzle_diameter?.[0] || "0.4";
      if (!map.has(model)) map.set(model, []);
      map.get(model)!.push({ name: m.name, nozzle });
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [ctx.profiles]);

  const selectedMachineModel = ctx.selectedMachine?.printer_model || "";
  const selectedNozzle = ctx.selectedMachine?.nozzle_diameter?.[0] || "0.4";
  const selectedPlateType = PLATE_TYPES.find((item) => item.value === buildPlateType) || PLATE_TYPES[0];

  const handleMachineModelChange = (model: string) => {
    if (model === "__empty__") {
      ctx.setSliceParam("machine", "");
      return;
    }
    const variants = machineGroups.find(([groupModel]) => groupModel === model)?.[1] || [];
    const nextMachine =
      variants.find((variant) => variant.nozzle === selectedNozzle)?.name ||
      variants[0]?.name ||
      "";
    ctx.setSliceParam("machine", nextMachine);
  };

  const plateTransformSummary = useMemo(() => {
    if (!currentLayout) {
      return {
        position: [0, 0, 0],
        rotation: [0, 0, 0],
        scale: [100, 100, 100],
      };
    }
    const matrix = mat12To4(currentLayout.userMatrix);
    const pos = { x: matrix.elements[12], y: matrix.elements[13], z: matrix.elements[14] };
    return {
      position: [pos.x, pos.y, pos.z],
      rotation: [0, 0, 0],
      scale: [100, 100, 100],
    };
  }, [currentLayout]);

  const canPreview = !!ctx.gcodePreview;
  const totalLayers = ctx.gcodePreview?.totalLayers || 0;
  const activeLayerDisplay =
    ctx.gcodeLayerIndex < 0 ? "全部" : `${ctx.gcodeLayerIndex + 1} / ${totalLayers}`;
  const fileSize =
    ctx.gcodeList && ctx.gcodeList.length > 0
      ? ctx.gcodeList.reduce((sum, item) => sum + item.size, 0)
      : 0;
    const modelSizeText = formatModelSize(ctx.modelInfo);

  const handleFile = async (file: File) => {
    try {
      await ctx.loadFile(file);
    } catch (err) {
      console.error("加载模型失败:", err);
      alert(err instanceof Error ? err.message : "加载模型失败");
    }
  };

  return (
    <div className={`flex h-full min-h-0 flex-col ${t.app}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".3mf,.stl,.obj,.step,.stp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
          e.target.value = "";
        }}
      />

      <header className={`h-12 shrink-0 border-b px-3 ${t.title}`}>
        <div className="flex h-full items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="mr-1 flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full border border-[#e0443e] bg-[#ff5f57]" />
              <span className="h-3 w-3 rounded-full border border-[#dea123] bg-[#ffbd2e]" />
              <span className="h-3 w-3 rounded-full border border-[#1aab29] bg-[#28c940]" />
            </div>

            <div className="mr-3 flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-[#10b981] to-[#059669] text-white">
                <Cpu className="h-3.5 w-3.5" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-sm font-bold tracking-tight">Web Slicer Studio</span>
                <span className={`rounded px-1 py-0.5 text-[9px] font-semibold ${t.panelSoft} ${t.subtle}`}>
                  Beta
                </span>
              </div>
            </div>

            <nav className="flex items-center gap-1">
              <button
                onClick={() => ctx.setViewMode("model")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  ctx.viewMode === "model" ? t.tabActive : t.tabIdle
                }`}
              >
                准备
              </button>
              <button
                onClick={() => canPreview && ctx.setViewMode("gcode")}
                disabled={!canPreview}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                  ctx.viewMode === "gcode" ? t.tabActive : t.tabIdle
                }`}
              >
                预览
              </button>
            </nav>
          </div>

            <div className="flex items-center gap-1.5">
            <button
              onClick={() => fileInputRef.current?.click()}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${t.hover}`}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">打开</span>
            </button>

            <button
              onClick={() => ctx.setTheme(ctx.theme === "dark" ? "light" : "dark")}
              className={`rounded-md p-1.5 transition-colors ${t.hover}`}
              title={ctx.theme === "dark" ? "切换浅色模式" : "切换深色模式"}
            >
              {ctx.theme === "dark" ? (
                <Sun className="h-3.5 w-3.5 text-yellow-400" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-slate-500" />
              )}
            </button>

            <button
              onClick={() => void ctx.doSlice()}
              disabled={
                !ctx.sliceEnabled ||
                !ctx.currentFile ||
                !ctx.sliceParams.machine ||
                !ctx.sliceParams.process ||
                !ctx.sliceParams.filament
              }
              className="flex items-center gap-1.5 rounded-md bg-[#10b981] px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#059669] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{ctx.slicePercent > 0 && ctx.slicePercent < 100 ? "切片中" : "切片"}</span>
            </button>

            <div className={`ml-1 flex h-7 w-7 items-center justify-center rounded-full ${t.panelSoft}`}>
              <Activity className="h-3.5 w-3.5" />
            </div>
          </div>
        </div>
      </header>

          <div className={`relative flex h-10 shrink-0 items-center border-b px-3 ${t.title}`}>
          <div className="flex items-center gap-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#10b981] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#059669]"
            >
              <FileUp className="h-3.5 w-3.5" />
              导入 3D 模型
            </button>
          </div>

            <div className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center">
              <div className={`pointer-events-auto hidden min-w-[240px] max-w-[min(560px,calc(100vw-26rem))] items-center gap-2 rounded-xl border px-3 py-1.5 text-[11px] shadow-sm md:flex ${t.panel}`}>
                <span className="truncate font-medium">
                  {ctx.currentFile?.name || "未载入模型"}
                </span>
                <span className={t.subtle}>
                  {currentPlateData ? `盘 ${currentPlateData.index}` : "等待导入"}
                </span>
                <span className={t.subtle}>对象 {currentObjects.length}</span>
              </div>
          </div>

            <div className="ml-auto w-[120px]" />
        </div>

        <div className="flex min-h-0 flex-1">
          <aside className={`flex w-[296px] shrink-0 flex-col border-r ${t.panel}`}>
            <div className="flex-1 overflow-y-auto p-3">
            <section className="mb-5">
              <div className="mb-2 flex items-center justify-between">
                <div className="text-[12px] font-semibold">打印机</div>
                <button
                  className={`rounded p-1 transition-colors ${t.hover}`}
                  title="打印机设置"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2">
                <Select
                  value={selectedMachineModel || "__empty__"}
                  onValueChange={handleMachineModelChange}
                >
                  <SelectTrigger className={`h-auto rounded-lg border px-3 py-2.5 shadow-none ${t.panelAlt}`}>
                    <div className="flex w-full items-center pr-5 text-left">
                      <div className="flex min-w-0 items-center">
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-medium">
                            {selectedMachineModel || "未选择打印机"}
                          </div>
                          <div className={`truncate text-[9px] ${t.muted}`}>
                            {selectedMachineModel
                              ? `${ctx.bedWidth} × ${ctx.bedDepth} × ${ctx.printableHeight} mm`
                              : "选择打印机型号"}
                          </div>
                        </div>
                      </div>
                    </div>
                  </SelectTrigger>
                  <SelectContent className="max-h-[360px]">
                    <SelectItem value="__empty__">-- 选择打印机 --</SelectItem>
                    {machineGroups.map(([model]) => (
                      <SelectItem key={model} value={model}>
                        {model}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={buildPlateType} onValueChange={(value) => setBuildPlateType(value as (typeof PLATE_TYPES)[number]["value"])}>
                  <SelectTrigger className={`h-auto rounded-lg border px-2.5 py-2.5 shadow-none ${t.panelAlt}`}>
                    <div className="flex w-full items-center gap-2.5 pr-5 text-left">
                      <div className={`relative h-11 w-14 shrink-0 overflow-hidden rounded-md border border-black/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] ${platePreviewClass(selectedPlateType.value)}`}>
                        <div className={`absolute inset-0 ${platePreviewOverlayClass(selectedPlateType.value)}`} />
                        <div className="absolute inset-[4px] rounded-[5px] border border-white/20" />
                        <div className="absolute left-1/2 top-[3px] h-1.5 w-5 -translate-x-1/2 rounded-full bg-black/10" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-medium">{selectedPlateType.label}</div>
                        <div className={`truncate text-[9px] ${t.muted}`}>{selectedPlateType.desc}</div>
                      </div>
                    </div>
                  </SelectTrigger>
                  <SelectContent className="max-h-[280px]">
                    {PLATE_TYPES.map((item) => (
                      <SelectItem key={item.value} value={item.value} className="pl-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className={`relative h-11 w-14 shrink-0 overflow-hidden rounded-md border border-black/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] ${platePreviewClass(item.value)}`}>
                            <div className={`absolute inset-0 ${platePreviewOverlayClass(item.value)}`} />
                            <div className="absolute inset-[4px] rounded-[5px] border border-white/20" />
                            <div className="absolute left-1/2 top-[3px] h-1.5 w-5 -translate-x-1/2 rounded-full bg-black/10" />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-medium">{item.label}</div>
                            <div className={`truncate text-[10px] ${t.muted}`}>{item.desc}</div>
                          </div>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </section>

            <section className="mb-5">
              <div className="mb-2 flex items-center justify-between">
                <div className="text-[12px] font-semibold">构建板</div>
                <div className={`flex items-center gap-2 text-[10px] font-mono ${t.subtle}`}>
                  <span>{ctx.plates.length}</span>
                  <ChevronsUpDown className="h-3 w-3" />
                </div>
              </div>
              <div className="space-y-1">
                {ctx.plates.map((plate, index) => {
                  const layout = ctx.plateLayouts[plate.index];
                  const isActive = index === ctx.currentPlate;
                  const objectCount = layout?.instances.length || 0;
                    const isEmpty = !layout || layout.instances.length === 0;
                    const filamentSwatches = plateFilamentSwatches[plate.index] || [];

                  return (
                    <div
                      key={plate.index}
                      onClick={() => ctx.switchPlate(index)}
                        className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 transition-colors ${
                        isActive
                          ? "bg-[#10b981]/10 text-[#10b981]"
                          : `${t.hover}`
                      }`}
                    >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border ${isActive ? "border-[#10b981]/30 bg-white/60" : "border-black/5 bg-white/40"}`}>
                            {plateThumbs[plate.index] ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={plateThumbs[plate.index]}
                                alt={`构建板 ${plate.index} 缩略图`}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <SquareStack className={`h-4 w-4 ${isActive ? "text-[#10b981]" : t.subtle}`} />
                            )}
                        </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-xs font-medium">构建板 {plate.index} (Plate {plate.index})</span>
                            </div>
                              <div className={`mt-0.5 flex items-center gap-2 text-[10px] ${t.muted}`}>
                                <span>{isEmpty ? "空盘" : `${objectCount} 个对象`}</span>
                                {filamentSwatches.length > 0 && (
                                  <div className="flex items-center gap-1">
                                    {filamentSwatches.map((color, swatchIndex) => (
                                      <span
                                        key={`${plate.index}-${color}-${swatchIndex}`}
                                        className="h-2.5 w-2.5 rounded-[3px] border border-black/10"
                                        style={{ backgroundColor: color }}
                                        title={`耗材 ${swatchIndex + 1}`}
                                      />
                                    ))}
                                  </div>
                                )}
                              </div>
                        </div>
                      </div>
                      <div className={`text-[10px] font-mono ${isActive ? "text-[#10b981]" : t.subtle}`}>
                        {objectCount}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="mb-5">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[#10b981]" />
                  <div className="text-[12px] font-semibold">耗材列表</div>
                </div>
                <div className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold ${t.panelAlt}`}>
                  冲刷体积
                </div>
              </div>
                <div className={`mb-1 flex items-center justify-between px-0.5 text-[10px] ${t.muted}`}>
                <span>耗材丝</span>
                <div className="flex items-center gap-1">
                  <button onClick={ctx.createPlate} className={`rounded p-0.5 ${t.hover}`} title="添加构建板">
                    <Plus className="h-3 w-3" />
                  </button>
                  <button
                    onClick={() => currentPlateIndex != null && ctx.deletePlate(currentPlateIndex)}
                    disabled={currentPlateIndex == null || !isCurrentPlateEmpty}
                    className={`rounded p-0.5 disabled:opacity-30 ${t.hover}`}
                    title="删除当前空盘"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                  <button className={`rounded p-0.5 ${t.hover}`} title="预设">
                    <Save className="h-3 w-3" />
                  </button>
                  <button className={`rounded p-0.5 ${t.hover}`} title="更多">
                    <MoreHorizontal className="h-3 w-3" />
                  </button>
                </div>
              </div>
                <div className="grid grid-cols-2 gap-1.5">
                {ctx.filamentColors.map((color, index) => (
                    <div key={`${color}-${index}`} className={`rounded-md border px-1.5 py-1 ${t.panelAlt}`}>
                      <div className="flex items-center gap-1.5">
                      <div
                          className="flex h-5 w-5 items-center justify-center rounded-md border border-black/10 text-[10px] font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]"
                        style={{ backgroundColor: color, color: "#fff" }}
                      >
                        {index + 1}
                      </div>
                        <Box className={`h-3 w-3 shrink-0 ${t.subtle}`} />
                      <div className="min-w-0 flex-1">
                          <div className="truncate text-[11px] font-medium leading-none">
                          {ctx.sliceParams.filament || (index === 0 ? "PLA" : `耗材 ${index + 1}`)}
                        </div>
                      </div>
                        <MoreHorizontal className={`h-3 w-3 ${t.subtle}`} />
                    </div>
                  </div>
                ))}
              </div>
                <button className={`mt-2 flex h-10 w-full items-center justify-center gap-1 rounded-md border border-dashed text-xs font-medium ${t.panelAlt}`}>
                  <Plus className="h-3 w-3" />
                添加混色耗材
              </button>
            </section>

            <section className="mb-5">
              <div className="mb-2 flex items-center justify-between">
                <div className="text-[12px] font-semibold">对象列表</div>
                <div className={`text-[10px] font-mono ${t.subtle}`}>{currentObjects.length} Items</div>
              </div>
              <div className="space-y-2">
                {currentObjects.length === 0 ? (
                  <div className={`rounded-xl border px-3 py-3 text-xs ${t.panelAlt} ${t.muted}`}>
                    当前构建板为空。
                  </div>
                ) : (
                  currentObjects.map((item, idx) => (
                    <div key={item.objId} className={`rounded-xl border px-3 py-2.5 ${idx === 0 ? "border-[#10b981]/30 bg-[#10b981]/8" : t.panelAlt}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex items-start gap-2">
                          <div className="mt-1 h-3 w-3 rounded-full bg-orange-500" />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold">
                              {(ctx.currentFile?.name || "Object").replace(/\.[^.]+$/, "")}
                              {currentObjects.length > 1 ? ` #${item.objId}` : ""}
                            </div>
                            <div className={`text-[11px] ${t.muted}`}>
                                {modelSizeText
                                  ? modelSizeText
                                  : item.count > 1
                                  ? `实例 ${item.count}`
                                  : "单实例"}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              const target = Number(e.target.value);
                              if (!Number.isNaN(target) && currentPlateIndex != null) {
                                ctx.moveObject(currentPlateIndex, item.objId, target);
                                e.target.value = "";
                              }
                            }}
                            className={`w-[74px] rounded-md border px-1.5 py-1 text-[10px] ${t.input}`}
                          >
                            <option value="">移动</option>
                            {ctx.plates
                              .filter((plate) => plate.index !== currentPlateIndex)
                              .map((plate) => (
                                <option key={plate.index} value={plate.index}>
                                  盘 {plate.index}
                                </option>
                              ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section>
              <div className="mb-2 text-[12px] font-semibold">模型操作</div>
              <div className={`rounded-xl border p-3 ${t.panelAlt}`}>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <Metric label="位置" value={`${plateTransformSummary.position[0].toFixed(2)}, ${plateTransformSummary.position[1].toFixed(2)}, ${plateTransformSummary.position[2].toFixed(2)}`} />
                  <Metric label="旋转" value={`${plateTransformSummary.rotation[0]}, ${plateTransformSummary.rotation[1]}, ${plateTransformSummary.rotation[2]}`} />
                  <Metric label="缩放" value={`${plateTransformSummary.scale[0]}, ${plateTransformSummary.scale[1]}, ${plateTransformSummary.scale[2]}`} />
                </div>
                <label className={`mt-3 flex items-center gap-2 text-[11px] ${t.muted}`}>
                  <input type="checkbox" className="h-3.5 w-3.5 accent-[#10b981]" />
                  等比例缩放
                </label>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    onClick={() => currentPlateIndex != null && ctx.autoArrange(currentPlateIndex)}
                    disabled={currentPlateIndex == null || isCurrentPlateEmpty}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-40 ${t.input}`}
                  >
                    自动排列
                  </button>
                  <button
                    onClick={() => currentPlateIndex != null && ctx.addArray(currentPlateIndex, 2, 1, 10, 0)}
                    disabled={currentPlateIndex == null || isCurrentPlateEmpty}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-40 ${t.input}`}
                  >
                    阵列复制
                  </button>
                  <button
                    onClick={() => currentPlateIndex != null && ctx.mirrorPlate(currentPlateIndex)}
                    disabled={currentPlateIndex == null || isCurrentPlateEmpty}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-40 ${t.input}`}
                  >
                    镜像
                  </button>
                  <button
                    onClick={() => currentPlateIndex != null && ctx.resetPlate(currentPlateIndex)}
                    disabled={currentPlateIndex == null}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-40 ${t.input}`}
                  >
                    重置
                  </button>
                </div>
              </div>
            </section>
          </div>

          <div className={`flex items-center justify-between border-t px-3.5 py-2 text-[11px] ${ctx.theme === "dark" ? "border-white/10" : "border-[#e5e7eb]"}`}>
            <div className="flex min-w-0 items-center gap-2">
              <Circle className="h-2.5 w-2.5 fill-[#10b981] text-[#10b981]" />
              <span className="truncate font-medium">
                {ctx.selectedMachine?.printer_model || ctx.sliceParams.machine || "未连接打印机"}
              </span>
              <span className={t.muted}>Online</span>
            </div>
            <div className={`font-mono ${t.muted}`}>{ctx.bedWidth} × {ctx.bedDepth} × {ctx.printableHeight} mm</div>
          </div>
        </aside>

        <main className="relative min-w-0 flex-1">
          <div className={`relative h-full w-full ${t.viewerWrap}`}>
            <Viewer3D />
            {ctx.viewMode === "gcode" && ctx.gcodePreview && <GCodeOverlay preview={ctx.gcodePreview} />}

            {ctx.viewMode !== "gcode" && (
              <div className="pointer-events-none absolute left-1/2 top-4 z-[15] w-[min(920px,calc(100%-2rem))] -translate-x-1/2">
                <div className="pointer-events-auto flex w-full flex-col items-center gap-2">
                  <div className={`flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border px-1.5 py-1 shadow-xl backdrop-blur-xl ${t.panel}`}>
                  {[
                    {
                      key: "move" as const,
                      title: "移动",
                      icon: Move,
                      onClick: () => setActiveCenterTool("move"),
                      active: activeCenterTool === "move",
                      disabled: false,
                    },
                    {
                      key: "rotate" as const,
                      title: "旋转",
                      icon: RotateCw,
                      onClick: () => setActiveCenterTool("rotate"),
                      active: activeCenterTool === "rotate",
                      disabled: false,
                    },
                    {
                      key: "scale" as const,
                      title: "缩放",
                      icon: Maximize2,
                      onClick: () => setActiveCenterTool("scale"),
                      active: activeCenterTool === "scale",
                      disabled: false,
                    },
                  ].map(({ icon: Icon, ...item }) => (
                    <button
                      key={item.key}
                      onClick={item.onClick}
                      disabled={item.disabled}
                      title={item.title}
                      className={`shrink-0 rounded-xl p-2 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                        item.active
                          ? ctx.theme === "dark"
                            ? "bg-white/15 text-[#10b981]"
                            : "bg-[#10b981]/10 text-[#10b981]"
                          : ctx.theme === "dark"
                            ? "text-slate-300 hover:bg-white/5"
                            : "text-gray-600 hover:bg-gray-100"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  ))}

                  <div className={`mx-1 h-8 w-px shrink-0 ${ctx.theme === "dark" ? "bg-white/10" : "bg-[#d1d5db]"}`} />

                  {[
                    {
                      key: "mirror" as const,
                      title: "镜像",
                      icon: FlipHorizontal2,
                      onClick: () => {
                        setActiveCenterTool("mirror");
                        if (currentPlateIndex != null) ctx.mirrorPlate(currentPlateIndex);
                      },
                      active: activeCenterTool === "mirror",
                      disabled: currentPlateIndex == null || isCurrentPlateEmpty,
                    },
                    {
                      key: "arrange" as const,
                      title: "排列",
                      icon: Grid3X3,
                      onClick: () => {
                        setActiveCenterTool("arrange");
                        if (currentPlateIndex != null) ctx.autoArrange(currentPlateIndex);
                      },
                      active: activeCenterTool === "arrange",
                      disabled: currentPlateIndex == null || isCurrentPlateEmpty,
                    },
                    {
                      key: "reset" as const,
                      title: "重置",
                      icon: RotateCcw,
                      onClick: () => {
                        setActiveCenterTool("reset");
                        if (currentPlateIndex != null) ctx.resetPlate(currentPlateIndex);
                      },
                      active: activeCenterTool === "reset",
                      disabled: currentPlateIndex == null,
                    },
                    {
                      key: "array" as const,
                      title: "阵列",
                      icon: SquareStack,
                      onClick: () => {
                        setActiveCenterTool("array");
                        if (currentPlateIndex != null) ctx.addArray(currentPlateIndex, 2, 1, 10, 0);
                      },
                      active: activeCenterTool === "array",
                      disabled: currentPlateIndex == null || isCurrentPlateEmpty,
                    },
                  ].map(({ icon: Icon, ...item }) => (
                    <button
                      key={item.key}
                      onClick={item.onClick}
                      disabled={item.disabled}
                      title={item.title}
                      className={`shrink-0 rounded-xl p-2 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                        item.active
                          ? ctx.theme === "dark"
                            ? "bg-white/15 text-[#10b981]"
                            : "bg-[#10b981]/10 text-[#10b981]"
                          : ctx.theme === "dark"
                            ? "text-slate-300 hover:bg-white/5"
                            : "text-gray-600 hover:bg-gray-100"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  ))}

                  <div className={`mx-1 h-8 w-px shrink-0 ${ctx.theme === "dark" ? "bg-white/10" : "bg-[#d1d5db]"}`} />

                  <button
                    onClick={() => setActiveCenterTool("measure")}
                    title="测量"
                    className={`shrink-0 rounded-xl p-2 transition-colors ${
                      activeCenterTool === "measure"
                        ? ctx.theme === "dark"
                          ? "bg-white/15 text-[#10b981]"
                          : "bg-[#10b981]/10 text-[#10b981]"
                        : ctx.theme === "dark"
                          ? "text-slate-300 hover:bg-white/5"
                          : "text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    <Ruler className="h-4 w-4" />
                  </button>

                  <div className={`mx-1 h-8 w-px shrink-0 ${ctx.theme === "dark" ? "bg-white/10" : "bg-[#d1d5db]"}`} />

                  <button
                    onClick={ctx.undo}
                    disabled={!ctx.canUndo}
                    title="撤销"
                    className={`shrink-0 rounded-xl p-2 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                      ctx.theme === "dark"
                        ? "text-slate-300 hover:bg-white/5"
                        : "text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    <Undo2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={ctx.redo}
                    disabled={!ctx.canRedo}
                    title="重做"
                    className={`shrink-0 rounded-xl p-2 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                      ctx.theme === "dark"
                        ? "text-slate-300 hover:bg-white/5"
                        : "text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    <Redo2 className="h-4 w-4" />
                  </button>
                </div>

                  <div className="inline-flex w-fit rounded-xl bg-black px-4 py-1.5 text-[13px] font-bold text-white shadow-lg">
                    {currentPlateIndex != null ? `${ctx.plates.length} 盘 · 当前: ${currentPlateIndex}` : "未选择构建板"}
                  </div>
                </div>
              </div>
            )}

            {ctx.viewMode === "gcode" && ctx.gcodePreview && (
              <div className={`absolute right-4 top-20 bottom-24 z-[15] w-16 rounded-2xl border p-2 shadow-2xl backdrop-blur ${t.panel}`}>
                <div className="flex h-full flex-col items-center justify-between">
                  <div className="text-center">
                    <div className="text-[10px] font-bold text-[#10b981]">
                      {ctx.gcodeLayerIndex < 0
                        ? "ALL"
                        : `${ctx.gcodePreview.layers[ctx.gcodeLayerIndex]?.z.toFixed(2) || "0.00"}mm`}
                    </div>
                    <div className={`text-[9px] ${t.muted}`}>{activeLayerDisplay}</div>
                  </div>

                  <button
                    onClick={() =>
                      ctx.setGcodeLayerIndex(
                        Math.min(totalLayers - 1, ctx.gcodeLayerIndex < 0 ? 0 : ctx.gcodeLayerIndex + 1)
                      )
                    }
                    className={`rounded-lg p-1 ${t.hover}`}
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>

                  <div className="flex flex-1 items-center justify-center py-3">
                    <input
                      type="range"
                      min={-1}
                      max={Math.max(totalLayers - 1, 0)}
                      value={ctx.gcodeLayerIndex}
                      onChange={(e) => ctx.setGcodeLayerIndex(Number(e.target.value))}
                      className="h-44 w-44 -rotate-90 accent-[#10b981]"
                    />
                  </div>

                  <button
                    onClick={() => ctx.setGcodeLayerIndex(Math.max(-1, ctx.gcodeLayerIndex - 1))}
                    className={`rounded-lg p-1 ${t.hover}`}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>

                  <div className={`w-full border-t pt-2 text-center text-[10px] ${t.muted}`}>
                    {formatDuration(
                      ctx.gcodeLayerIndex >= 0
                        ? ctx.gcodePreview.layers[ctx.gcodeLayerIndex]?.time || 0
                        : ctx.gcodePreview.totalTime
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="pointer-events-none absolute bottom-4 left-1/2 z-[15] w-[min(780px,calc(100%-2rem))] -translate-x-1/2">
              <div className={`pointer-events-auto rounded-2xl border px-4 py-2.5 shadow-xl backdrop-blur-2xl ${t.panel}`}>
                {ctx.slicePercent > 0 && ctx.slicePercent < 100 ? (
                  <div className="flex items-center gap-3">
                    <Cpu className="h-4 w-4 shrink-0 animate-spin text-[#10b981]" />
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-medium text-[#10b981]">{ctx.sliceProgress || "切片中..."}</span>
                        <span className="font-mono">{ctx.slicePercent}%</span>
                      </div>
                      <div className={`h-1 overflow-hidden rounded-full ${t.panelSoft}`}>
                        <div
                          className="h-full bg-[#10b981] transition-all"
                          style={{ width: `${ctx.slicePercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ) : ctx.gcodePreview ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
                      <BottomStat
                        icon={<Clock3 className="h-3.5 w-3.5" />}
                        label="打印时间"
                        value={formatDuration(ctx.gcodePreview.totalTime)}
                        tone="text-[#10b981]"
                        theme={ctx.theme}
                      />
                      <BottomStat
                        icon={<Layers3 className="h-3.5 w-3.5" />}
                        label="总层数"
                        value={`${ctx.gcodePreview.totalLayers} 层`}
                        tone="text-blue-500"
                        theme={ctx.theme}
                      />
                      <BottomStat
                        icon={<Package2 className="h-3.5 w-3.5" />}
                        label="耗材重量"
                        value={`${ctx.gcodePreview.totalMass.toFixed(2)} g`}
                        tone="text-purple-500"
                        theme={ctx.theme}
                      />
                      <BottomStat
                        icon={<Download className="h-3.5 w-3.5" />}
                        label="文件体积"
                        value={formatBytes(fileSize)}
                        tone="text-amber-500"
                        theme={ctx.theme}
                      />
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        onClick={() => void ctx.doSlice()}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${t.hover}`}
                      >
                        重新切片
                      </button>
                      <button
                        onClick={ctx.downloadGcode}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${t.hover}`}
                      >
                        导出 G-code
                      </button>
                      {ctx.project3mfUrl && (
                        <button
                          onClick={ctx.downloadProject3mf}
                          className="rounded-lg bg-[#10b981] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#059669]"
                        >
                          导出工程 3MF
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className={`flex items-center justify-between gap-3 text-xs ${t.muted}`}>
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-3.5 w-3.5 text-[#10b981]" />
                      <span>模型已就绪，完成机型 / 工艺 / 耗材选择后即可切片。</span>
                    </div>
                    <button
                      onClick={() => void ctx.doSlice()}
                      disabled={
                        !ctx.sliceEnabled ||
                        !ctx.currentFile ||
                        !ctx.sliceParams.machine ||
                        !ctx.sliceParams.process ||
                        !ctx.sliceParams.filament
                      }
                      className="rounded-lg bg-[#10b981] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#059669] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      开始切片
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>

        <StudioRightSidebar />
      </div>
    </div>
  );
}

function BottomStat({
  icon,
  label,
  value,
  tone,
  theme,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: string;
  theme: "dark" | "light";
}) {
  const subtle = theme === "dark" ? "text-slate-500" : "text-gray-400";
  const strong = theme === "dark" ? "text-slate-100" : "text-gray-800";

  return (
    <div className="flex items-center gap-2 rounded-lg px-2.5 py-1">
      <div className={tone}>{icon}</div>
      <div className="leading-tight">
        <div className={`text-[10px] font-medium ${subtle}`}>{label}</div>
        <div className={`text-xs font-bold font-mono ${strong}`}>{value}</div>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="mb-1 text-[10px] text-slate-400 dark:text-slate-500">{label}</div>
      <div className="text-[11px] font-semibold leading-4 text-slate-800 dark:text-slate-100">{value}</div>
    </div>
  );
}
