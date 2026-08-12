"use client";

import { useMemo, useRef, useState } from "react";
import {
  Download,
  Gauge,
  Grid3X3,
  Layers3,
  Package2,
  Palette,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Sliders,
  Sparkles,
  Thermometer,
  Upload,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getTypeColor, getTypeLabel } from "@/lib/gcode-types";
import { INFILL_PATTERNS, SUPPORT_TYPES, SURFACE_PATTERNS } from "@/lib/types";

type TabId = "process" | "quality" | "strength" | "support" | "preview" | "tools";

const TABS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "process", label: "工艺", icon: Sliders },
  { id: "quality", label: "质量", icon: Settings2 },
  { id: "strength", label: "强度", icon: Grid3X3 },
  { id: "support", label: "支撑", icon: ShieldCheck },
  { id: "preview", label: "预览", icon: Layers3 },
  { id: "tools", label: "其他", icon: Thermometer },
];

const PLATE_TYPES = [
  { value: "pei-textured", label: "PEI 纹理", desc: "哑光质感，强附着" },
  { value: "smooth-pei", label: "PEI 光面", desc: "更平整的首层表面" },
  { value: "engineering", label: "工程板", desc: "适合高温与工程材料" },
] as const;

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0s";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatModelDimensions(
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
  return `${modelInfo.sizeX.toFixed(1)} × ${modelInfo.sizeY.toFixed(1)} × ${modelInfo.sizeZ.toFixed(1)} mm`;
}

function shellClasses(theme: "dark" | "light") {
  return theme === "dark"
    ? {
        panel: "bg-[#16181d] border-white/10 text-slate-200",
        section: "bg-white/5 border-white/10",
        input: "bg-white/5 border-white/10 text-slate-100",
        muted: "text-slate-400",
        subtle: "text-slate-500",
        hover: "hover:bg-white/5",
        activeTab: "bg-white/15 text-white shadow-xs",
        idleTab: "text-slate-400 hover:text-slate-200",
      }
    : {
        panel: "bg-white border-[#e5e7eb] text-[#1f2937]",
        section: "bg-[#f8fafc] border-[#e5e7eb]",
        input: "bg-white border-[#e5e7eb] text-[#1f2937]",
        muted: "text-gray-500",
        subtle: "text-gray-400",
        hover: "hover:bg-gray-100",
        activeTab: "bg-white text-[#10b981] shadow-xs font-semibold",
        idleTab: "text-gray-500 hover:text-gray-700",
      };
}

export default function StudioRightSidebar() {
  const ctx = useApp();
  const [activeTab, setActiveTab] = useState<TabId>("process");
  const [presetName, setPresetName] = useState("");
  const [selectedPreset, setSelectedPreset] = useState("");
  const [buildPlateType, setBuildPlateType] = useState<(typeof PLATE_TYPES)[number]["value"]>("pei-textured");
  const importPresetInputRef = useRef<HTMLInputElement>(null);

  const c = shellClasses(ctx.theme);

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

  const presetNames = Object.keys(ctx.presets);
  const sortedTypes = ctx.gcodePreview
    ? [...ctx.gcodePreview.allTypes].sort(
        (a, b) => (ctx.gcodePreview?.stats[b]?.time || 0) - (ctx.gcodePreview?.stats[a]?.time || 0)
      )
    : [];
  const modelDimensions = formatModelDimensions(ctx.modelInfo);

  return (
    <aside className={`flex h-full w-[308px] shrink-0 flex-col border-l ${c.panel}`}>
      <div className={`border-b px-4 py-3 ${ctx.theme === "dark" ? "border-white/10" : "border-[#e5e7eb]"}`}>
          <div className="mb-3">
            <div className="mb-1.5 flex items-center gap-1.5">
              <Package2 className="h-3.5 w-3.5 text-[#10b981]" />
              <span className="text-xs font-semibold">打印机</span>
            </div>
            <Select
              value={ctx.sliceParams.machine || "__empty__"}
              onValueChange={(value) =>
                ctx.setSliceParam("machine", value === "__empty__" ? "" : value)
              }
            >
              <SelectTrigger
                className={`h-11 rounded-xl border px-3 text-left text-sm font-medium shadow-none ${c.input} ${
                  ctx.theme === "dark"
                    ? "data-[placeholder]:text-slate-400"
                    : "data-[placeholder]:text-gray-400"
                }`}
              >
                <SelectValue placeholder="-- 选择打印机 --" />
              </SelectTrigger>
              <SelectContent className="max-h-[360px]">
                <SelectItem value="__empty__">-- 选择打印机 --</SelectItem>
                {machineGroups.map(([model, variants]) =>
                  variants.length <= 1 ? (
                    <SelectItem key={variants[0].name} value={variants[0].name}>
                      {model}
                    </SelectItem>
                  ) : (
                    <SelectGroup key={model}>
                      <SelectLabel>{model}</SelectLabel>
                      {variants.map((variant) => (
                        <SelectItem key={variant.name} value={variant.name}>
                          {variant.nozzle}mm 喷嘴
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  )
                )}
              </SelectContent>
            </Select>
          </div>

        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Sliders className="h-3.5 w-3.5 text-[#10b981]" />
            <span className="text-xs font-semibold">切片参数 (Process)</span>
          </div>
          <span className={`rounded px-1.5 py-0.5 text-[10px] font-mono text-[#10b981] ${c.section}`}>
            {ctx.sliceParams.process || "未选择"}
          </span>
        </div>

        <Select
          value={ctx.sliceParams.process || "__empty__"}
          onValueChange={(value) =>
            ctx.setSliceParam("process", value === "__empty__" ? "" : value)
          }
          disabled={!ctx.sliceParams.machine}
        >
          <SelectTrigger
            className={`h-11 rounded-xl border px-3 text-left text-sm font-medium shadow-none ${c.input} ${
              ctx.theme === "dark"
                ? "data-[placeholder]:text-slate-400"
                : "data-[placeholder]:text-gray-400"
            }`}
          >
            <SelectValue placeholder={ctx.sliceParams.machine ? "-- 选择工艺 --" : "请先选择机型"} />
          </SelectTrigger>
          <SelectContent className="max-h-[360px]">
            <SelectItem value="__empty__">
              {ctx.sliceParams.machine ? "-- 选择工艺 --" : "请先选择机型"}
            </SelectItem>
            {ctx.compatibleProcesses.map((process) => (
              <SelectItem key={process} value={process}>
                {process}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className={`mt-2.5 flex items-center gap-0.5 rounded-lg border p-0.5 ${c.section}`}>
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-1 items-center justify-center gap-1 rounded py-1 text-[10px] font-medium transition-colors ${
                  active ? c.activeTab : c.idleTab
                }`}
                title={tab.label}
              >
                <Icon className="h-3 w-3" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === "process" && (
          <div className="space-y-5">
            <ProcessSection title="热床类型" icon={<SquareIcon />}>
              <Select
                value={buildPlateType}
                onValueChange={(value) =>
                  setBuildPlateType(value as (typeof PLATE_TYPES)[number]["value"])
                }
              >
                <SelectTrigger className={`h-auto rounded-xl border px-3 py-2.5 shadow-none ${c.input}`}>
                  <div className="flex min-w-0 items-center gap-3 text-left">
                    <div className="h-10 w-10 shrink-0 rounded-lg border border-black/5 bg-[repeating-linear-gradient(45deg,rgba(0,0,0,0.06)_0px,rgba(0,0,0,0.06)_1px,transparent_1px,transparent_4px)] bg-[#a59f95]" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">
                        {PLATE_TYPES.find((item) => item.value === buildPlateType)?.label}
                      </div>
                      <div className={`truncate text-[11px] ${c.muted}`}>
                        {PLATE_TYPES.find((item) => item.value === buildPlateType)?.desc}
                      </div>
                    </div>
                  </div>
                </SelectTrigger>
                <SelectContent className="max-h-[280px]">
                  {PLATE_TYPES.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </ProcessSection>

            <ProcessSection title="层高" icon={<Layers3 className="h-3.5 w-3.5 text-[#10b981]" />}>
              <NumberField label="层高 (Layer Height)" value={ctx.quality.layerHeight} unit="mm" onChange={(v) => ctx.setQuality({ layerHeight: v })} inputClass={c.input} muted={c.muted} step={0.01} />
              <NumberField label="首层层高 (First Layer Height)" value={ctx.quality.initialLayerHeight} unit="mm" onChange={(v) => ctx.setQuality({ initialLayerHeight: v })} inputClass={c.input} muted={c.muted} step={0.01} />
            </ProcessSection>

            <ProcessSection title="线宽" icon={<Sparkles className="h-3.5 w-3.5 text-[#10b981]" />}>
              <NumberField label="默认线宽 (Default Line Width)" value={ctx.quality.lineWidth} unit="mm" onChange={(v) => ctx.setQuality({ lineWidth: v })} inputClass={c.input} muted={c.muted} step={0.01} />
            </ProcessSection>

            <ProcessSection title="壁" icon={<Grid3X3 className="h-3.5 w-3.5 text-[#10b981]" />}>
              <NumberField label="壁层数 (Wall Loops)" value={ctx.strength.wallLoops} unit="" onChange={(v) => ctx.setStrength({ wallLoops: Math.round(v) })} inputClass={c.input} muted={c.muted} />
              <NumberField label="顶层厚度 (Top Shell Thickness)" value={ctx.strength.topShellThickness} unit="mm" onChange={(v) => ctx.setStrength({ topShellThickness: v })} inputClass={c.input} muted={c.muted} step={0.1} />
              <NumberField label="底层厚度 (Bottom Shell Thickness)" value={ctx.strength.bottomShellThickness} unit="mm" onChange={(v) => ctx.setStrength({ bottomShellThickness: v })} inputClass={c.input} muted={c.muted} step={0.1} />
            </ProcessSection>

            <button
              onClick={() => {
                ctx.setQuality({
                  layerHeight: 0.2,
                  initialLayerHeight: 0.2,
                  lineWidth: 0.42,
                });
                ctx.setStrength({
                  wallLoops: 2,
                  topShellThickness: 1,
                  bottomShellThickness: 0,
                });
              }}
              className={`flex w-full items-center justify-center gap-1 rounded-xl border px-3 py-2 text-sm font-medium ${c.input} ${c.hover}`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              恢复默认
            </button>
          </div>
        )}

        {activeTab === "quality" && (
          <div className="space-y-5">
            <Card title="层高" icon={<Layers3 className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
              <NumberRow label="层高" value={ctx.quality.layerHeight} unit="mm" onChange={(v) => ctx.setQuality({ layerHeight: v })} inputClass={c.input} muted={c.muted} step={0.01} />
              <NumberRow label="首层层高" value={ctx.quality.initialLayerHeight} unit="mm" onChange={(v) => ctx.setQuality({ initialLayerHeight: v })} inputClass={c.input} muted={c.muted} step={0.01} />
            </Card>

            <Card title="线宽" icon={<Grid3X3 className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
              <NumberRow label="默认线宽" value={ctx.quality.lineWidth} unit="mm" onChange={(v) => ctx.setQuality({ lineWidth: v })} inputClass={c.input} muted={c.muted} step={0.01} />
              <NumberRow label="外墙线宽" value={ctx.quality.outerWallLineWidth} unit="mm" onChange={(v) => ctx.setQuality({ outerWallLineWidth: v })} inputClass={c.input} muted={c.muted} step={0.01} />
              <NumberRow label="内墙线宽" value={ctx.quality.innerWallLineWidth} unit="mm" onChange={(v) => ctx.setQuality({ innerWallLineWidth: v })} inputClass={c.input} muted={c.muted} step={0.01} />
              <NumberRow label="顶面线宽" value={ctx.quality.topSurfaceLineWidth} unit="mm" onChange={(v) => ctx.setQuality({ topSurfaceLineWidth: v })} inputClass={c.input} muted={c.muted} step={0.01} />
              <NumberRow label="填充线宽" value={ctx.quality.infillLineWidth} unit="mm" onChange={(v) => ctx.setQuality({ infillLineWidth: v })} inputClass={c.input} muted={c.muted} step={0.01} />
            </Card>

            <Card title="速度与温度" icon={<Gauge className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
              <NumberRow label="打印速度" value={ctx.quality.printSpeed} unit="mm/s" onChange={(v) => ctx.setQuality({ printSpeed: v })} inputClass={c.input} muted={c.muted} />
              <NumberRow label="外墙速度" value={ctx.quality.outerWallSpeed} unit="mm/s" onChange={(v) => ctx.setQuality({ outerWallSpeed: v })} inputClass={c.input} muted={c.muted} />
              <NumberRow label="内墙速度" value={ctx.quality.innerWallSpeed} unit="mm/s" onChange={(v) => ctx.setQuality({ innerWallSpeed: v })} inputClass={c.input} muted={c.muted} />
              <NumberRow label="顶面速度" value={ctx.quality.topSurfaceSpeed} unit="mm/s" onChange={(v) => ctx.setQuality({ topSurfaceSpeed: v })} inputClass={c.input} muted={c.muted} />
              <NumberRow label="填充速度" value={ctx.quality.infillSpeed} unit="mm/s" onChange={(v) => ctx.setQuality({ infillSpeed: v })} inputClass={c.input} muted={c.muted} />
              <NumberRow label="空驶速度" value={ctx.quality.travelSpeed} unit="mm/s" onChange={(v) => ctx.setQuality({ travelSpeed: v })} inputClass={c.input} muted={c.muted} />
              <NumberRow label="热床温度" value={ctx.quality.bedTemperature} unit="°C" onChange={(v) => ctx.setQuality({ bedTemperature: v })} inputClass={c.input} muted={c.muted} />
              <NumberRow label="喷嘴温度" value={ctx.quality.nozzleTemperature} unit="°C" onChange={(v) => ctx.setQuality({ nozzleTemperature: v })} inputClass={c.input} muted={c.muted} />
            </Card>
          </div>
        )}

        {activeTab === "strength" && (
          <div className="space-y-5">
            <Card title="壁与壳体" icon={<Grid3X3 className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
              <NumberRow label="壁层数" value={ctx.strength.wallLoops} unit="层" onChange={(v) => ctx.setStrength({ wallLoops: Math.round(v) })} inputClass={c.input} muted={c.muted} />
              <NumberRow label="顶部壳体层数" value={ctx.strength.topShellLayers} unit="层" onChange={(v) => ctx.setStrength({ topShellLayers: Math.round(v) })} inputClass={c.input} muted={c.muted} />
              <NumberRow label="顶部壳体厚度" value={ctx.strength.topShellThickness} unit="mm" onChange={(v) => ctx.setStrength({ topShellThickness: v })} inputClass={c.input} muted={c.muted} step={0.1} />
              <NumberRow label="顶面密度" value={ctx.strength.topShellDensity ?? 100} unit="%" onChange={(v) => ctx.setStrength({ topShellDensity: v })} inputClass={c.input} muted={c.muted} step={5} />
              <SelectRow label="顶面图案" value={ctx.strength.topSurfacePattern} options={SURFACE_PATTERNS} onChange={(v) => ctx.setStrength({ topSurfacePattern: v })} inputClass={c.input} />
              <NumberRow label="底部壳体层数" value={ctx.strength.bottomShellLayers} unit="层" onChange={(v) => ctx.setStrength({ bottomShellLayers: Math.round(v) })} inputClass={c.input} muted={c.muted} />
              <NumberRow label="底部壳体厚度" value={ctx.strength.bottomShellThickness} unit="mm" onChange={(v) => ctx.setStrength({ bottomShellThickness: v })} inputClass={c.input} muted={c.muted} step={0.1} />
              <NumberRow label="底面密度" value={ctx.strength.bottomShellDensity ?? 100} unit="%" onChange={(v) => ctx.setStrength({ bottomShellDensity: v })} inputClass={c.input} muted={c.muted} step={5} />
              <SelectRow label="底面图案" value={ctx.strength.bottomSurfacePattern} options={SURFACE_PATTERNS} onChange={(v) => ctx.setStrength({ bottomSurfacePattern: v })} inputClass={c.input} />
            </Card>

            <Card title="填充" icon={<Sparkles className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
              <TextRow label="稀疏填充密度" value={ctx.strength.sparseInfillDensity} onChange={(v) => ctx.setStrength({ sparseInfillDensity: v })} inputClass={c.input} muted={c.muted} suffix="%" />
              <NumberRow label="填充多线" value={ctx.strength.infillEveryLayers} unit="层" onChange={(v) => ctx.setStrength({ infillEveryLayers: Math.max(1, Math.round(v)) })} inputClass={c.input} muted={c.muted} />
              <SelectRow label="稀疏填充图案" value={ctx.strength.sparseInfillPattern} options={INFILL_PATTERNS} onChange={(v) => ctx.setStrength({ sparseInfillPattern: v })} inputClass={c.input} />
              <SelectRow label="内部实心图案" value={ctx.strength.internalSolidInfillPattern} options={INFILL_PATTERNS} onChange={(v) => ctx.setStrength({ internalSolidInfillPattern: v })} inputClass={c.input} />
            </Card>
          </div>
        )}

        {activeTab === "support" && (
          <div className="space-y-5">
            <Card title="支撑" icon={<ShieldCheck className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
              <ToggleRow label="自动支撑" checked={ctx.support.enabled} onChange={(checked) => ctx.setSupport({ enabled: checked })} />
              <SelectRow label="类型" value={ctx.support.type} options={SUPPORT_TYPES} onChange={(v) => ctx.setSupport({ type: v })} inputClass={c.input} disabled={!ctx.support.enabled} />
              <NumberRow label="阈值角度" value={ctx.support.thresholdAngle} unit="°" onChange={(v) => ctx.setSupport({ thresholdAngle: Math.max(0, Math.min(90, v)) })} inputClass={c.input} muted={c.muted} disabled={!ctx.support.enabled} />
              <TextRow label="阈值支撑比例" value={ctx.support.thresholdOverlap} onChange={(v) => ctx.setSupport({ thresholdOverlap: v })} inputClass={c.input} muted={c.muted} suffix="mm 或 %" disabled={!ctx.support.enabled} />
              <ToggleRow label="仅在打印板生成" checked={ctx.support.onBuildPlateOnly} onChange={(checked) => ctx.setSupport({ onBuildPlateOnly: checked })} disabled={!ctx.support.enabled} />
            </Card>
          </div>
        )}

        {activeTab === "preview" && (
          <div className="space-y-5">
            <Card title="G-code 预览" icon={<Layers3 className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
              {ctx.gcodePreview ? (
                <>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <InfoTile label="总层数" value={`${ctx.gcodePreview.totalLayers} 层`} muted={c.muted} />
                    <InfoTile label="总耗时" value={formatDuration(ctx.gcodePreview.totalTime)} muted={c.muted} />
                    <InfoTile label="耗材重量" value={`${ctx.gcodePreview.totalMass.toFixed(2)} g`} muted={c.muted} />
                    <InfoTile label="当前层" value={ctx.gcodeLayerIndex < 0 ? "全部" : `${ctx.gcodeLayerIndex + 1}`} muted={c.muted} />
                  </div>

                  <div className="mt-3">
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span>分层查看</span>
                      <span className={c.muted}>
                        {ctx.gcodeLayerIndex < 0 ? "全部" : `${ctx.gcodeLayerIndex + 1} / ${ctx.gcodePreview.totalLayers}`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-1}
                      max={Math.max(ctx.gcodePreview.totalLayers - 1, 0)}
                      value={ctx.gcodeLayerIndex}
                      onChange={(e) => ctx.setGcodeLayerIndex(Number(e.target.value))}
                      className="w-full accent-[#10b981]"
                    />
                  </div>

                  <div className="mt-3 space-y-1">
                    {sortedTypes.map((type) => {
                      const stat = ctx.gcodePreview?.stats[type];
                      const visible = ctx.gcodeVisibleTypes.has(type);
                      return (
                        <button
                          key={type}
                          onClick={() => ctx.toggleGcodeType(type)}
                          className={`flex w-full items-center justify-between rounded-md border px-2 py-1.5 text-left text-[11px] transition-colors ${c.section} ${c.hover}`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full border border-white/20"
                              style={{ backgroundColor: getTypeColor(type), opacity: visible ? 1 : 0.25 }}
                            />
                            <span className={`truncate ${visible ? "" : "opacity-35"}`}>{getTypeLabel(type)}</span>
                          </div>
                          <span className={`shrink-0 ${c.muted}`}>{formatDuration(stat?.time || 0)}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className={`text-xs ${c.muted}`}>完成切片后可查看分层与走线类型。</div>
              )}
            </Card>
          </div>
        )}

        {activeTab === "tools" && (
          <div className="space-y-5">
            <Card title="打印机" icon={<Package2 className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
              <label className="mb-1 block text-[11px] font-medium">机型</label>
              <div className="mb-3">
                <Select
                  value={ctx.sliceParams.machine || "__empty__"}
                  onValueChange={(value) =>
                    ctx.setSliceParam("machine", value === "__empty__" ? "" : value)
                  }
                >
                  <SelectTrigger className={`h-10 rounded-md px-2 py-1.5 text-xs shadow-none ${c.input}`}>
                    <SelectValue placeholder="-- 选择打印机 --" />
                  </SelectTrigger>
                  <SelectContent className="max-h-[360px]">
                    <SelectItem value="__empty__">-- 选择打印机 --</SelectItem>
                    {machineGroups.map(([model, variants]) =>
                      variants.length <= 1 ? (
                        <SelectItem key={variants[0].name} value={variants[0].name}>
                          {model}
                        </SelectItem>
                      ) : (
                        <SelectGroup key={model}>
                          <SelectLabel>{model}</SelectLabel>
                          {variants.map((variant) => (
                            <SelectItem key={variant.name} value={variant.name}>
                              {variant.nozzle}mm 喷嘴
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      )
                    )}
                  </SelectContent>
                </Select>
              </div>

              <InfoLine label="热床尺寸" value={`${ctx.bedWidth} × ${ctx.bedDepth} × ${ctx.printableHeight} mm`} muted={c.muted} />
              <InfoLine label="工艺" value={ctx.sliceParams.process || "未选择"} muted={c.muted} />
              <InfoLine label="耗材" value={ctx.sliceParams.filament || "未选择"} muted={c.muted} />
            </Card>

            <Card title="耗材" icon={<Palette className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
              <label className="mb-1 block text-[11px] font-medium">耗材配置</label>
              <div className="mb-3">
                <Select
                  value={ctx.sliceParams.filament || "__empty__"}
                  onValueChange={(value) =>
                    ctx.setSliceParam("filament", value === "__empty__" ? "" : value)
                  }
                  disabled={!ctx.sliceParams.machine}
                >
                  <SelectTrigger className={`h-10 rounded-md px-2 py-1.5 text-xs shadow-none ${c.input}`}>
                    <SelectValue
                      placeholder={ctx.sliceParams.machine ? "-- 选择耗材 --" : "请先选择机型"}
                    />
                  </SelectTrigger>
                  <SelectContent className="max-h-[320px]">
                    <SelectItem value="__empty__">
                      {ctx.sliceParams.machine ? "-- 选择耗材 --" : "请先选择机型"}
                    </SelectItem>
                    {ctx.compatibleFilaments.map((filament) => (
                      <SelectItem key={filament} value={filament}>
                        {filament}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {ctx.filamentColors.map((color, index) => (
                  <div key={`${color}-${index}`} className={`rounded-md border px-2 py-1.5 ${c.section}`}>
                    <div className="flex items-center gap-2">
                      <div
                        className="h-4 w-4 rounded-sm border border-black/10"
                        style={{ backgroundColor: color }}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-medium">料槽 {index + 1}</div>
                        <div className={`truncate text-[10px] ${c.muted}`}>{color.toUpperCase()}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

              {ctx.modelInfo && (
              <Card title="模型信息" icon={<Layers3 className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <InfoTile label="尺寸" value={modelDimensions || "--"} muted={c.muted} />
                  <InfoTile label="三角面" value={String(ctx.modelInfo.facets)} muted={c.muted} />
                  <InfoTile label="体积" value={`${(ctx.modelInfo.volume / 1000).toFixed(2)} cm³`} muted={c.muted} />
                  <InfoTile label="流形" value={ctx.modelInfo.manifold ? "是" : "否"} muted={c.muted} />
                </div>
              </Card>
            )}

            <Card title="视图" icon={<Thermometer className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
              <ToggleRow label="显示热床" checked={ctx.showBed} onChange={() => ctx.toggleBed()} />
              <ToggleRow label="显示网格" checked={ctx.showGrid} onChange={() => ctx.toggleGrid()} />
              <ToggleRow label="自动旋转" checked={ctx.autoRotate} onChange={() => ctx.toggleAutoRotate()} />
              <button
                onClick={ctx.resetCamera}
                className={`mt-2 flex w-full items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-xs font-medium transition-colors ${c.input} ${c.hover}`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                重置相机
              </button>
            </Card>

            <Card title="光照" icon={<Gauge className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
              <SliderRow label="环境光" value={ctx.lightValues.ambient} min={0} max={2} step={0.01} onChange={(v) => ctx.updateLight("ambient", v)} muted={c.muted} />
              <SliderRow label="主光源" value={ctx.lightValues.key} min={0} max={3} step={0.01} onChange={(v) => ctx.updateLight("key", v)} muted={c.muted} />
              <SliderRow label="补光" value={ctx.lightValues.fill} min={0} max={3} step={0.01} onChange={(v) => ctx.updateLight("fill", v)} muted={c.muted} />
              <SliderRow label="背光" value={ctx.lightValues.back} min={0} max={3} step={0.01} onChange={(v) => ctx.updateLight("back", v)} muted={c.muted} />
              <button
                onClick={ctx.resetLight}
                className="mt-2 text-[11px] font-medium text-[#10b981]"
              >
                重置光照
              </button>
            </Card>

            <Card title="工艺预设" icon={<Sparkles className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
              <div className="mb-2 flex gap-1.5">
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="预设名称"
                  className={`min-w-0 flex-1 rounded-md border px-2 py-1.5 text-xs outline-none ${c.input}`}
                />
                <button
                  onClick={() => {
                    ctx.savePreset(presetName);
                    setPresetName("");
                  }}
                  className="rounded-md bg-[#10b981] px-2.5 py-1.5 text-[11px] font-semibold text-white"
                >
                  保存
                </button>
              </div>

              {presetNames.length > 0 && (
                <div className="mb-2 flex gap-1.5">
                  <select
                    value={selectedPreset}
                    onChange={(e) => setSelectedPreset(e.target.value)}
                    className={`min-w-0 flex-1 rounded-md border px-2 py-1.5 text-xs outline-none ${c.input}`}
                  >
                    <option value="">-- 选择预设 --</option>
                    {presetNames.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <button onClick={() => selectedPreset && ctx.loadPreset(selectedPreset)} className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium ${c.input}`}>
                    应用
                  </button>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                <button onClick={() => selectedPreset && ctx.exportPreset(selectedPreset)} disabled={!selectedPreset} className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium disabled:opacity-40 ${c.input}`}>
                  <Download className="mr-1 inline h-3.5 w-3.5" />
                  导出
                </button>
                <button onClick={() => selectedPreset && ctx.deletePreset(selectedPreset)} disabled={!selectedPreset} className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium text-red-500 disabled:opacity-40 ${c.input}`}>
                  删除
                </button>
                <button onClick={() => importPresetInputRef.current?.click()} className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium ${c.input}`}>
                  <Upload className="mr-1 inline h-3.5 w-3.5" />
                  导入
                </button>
                <input
                  ref={importPresetInputRef}
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      ctx.importPreset(String(reader.result || ""));
                    };
                    reader.readAsText(file);
                    e.target.value = "";
                  }}
                />
              </div>
            </Card>

            <Card title="导出" icon={<Download className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
              <div className="flex flex-wrap gap-1.5">
                <ActionButton label="G-code" onClick={ctx.downloadGcode} disabled={!ctx.sliceResultUrl} />
                <ActionButton label="3MF 工程" onClick={ctx.downloadProject3mf} disabled={!ctx.project3mfUrl} />
                <ActionButton label="导出 STL" onClick={() => void ctx.downloadStl()} disabled={!ctx.currentFile} />
                <ActionButton label="全部 G-code ZIP" onClick={ctx.downloadAllGcode} disabled={!ctx.gcodeList || ctx.gcodeList.length === 0} />
              </div>
              {ctx.sliceError && (
                <div className="mt-3 rounded-md border border-red-500/20 bg-red-500/10 p-2 text-[11px] text-red-500">
                  {ctx.sliceError}
                </div>
              )}
            </Card>
          </div>
        )}
      </div>

      <div className={`border-t px-4 py-3 ${ctx.theme === "dark" ? "border-white/10" : "border-[#e5e7eb]"}`}>
        <h3 className={`mb-2 text-[11px] font-semibold ${c.muted}`}>附加功能</h3>
        <div className="space-y-2">
          <ToggleRow label="Auto Supports" checked={ctx.support.enabled} onChange={(checked) => ctx.setSupport({ enabled: checked })} compact />
          <ToggleRow label="Brim / Skirt" checked={true} onChange={() => undefined} compact disabled />
          <ToggleRow label="Top Surface Ironing" checked={false} onChange={() => undefined} compact disabled />
        </div>
      </div>
    </aside>
  );
}

function ProcessSection({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-2 flex items-center gap-2 text-[12px] font-semibold">
        {icon}
        <span>{title}</span>
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function NumberField({
  label,
  value,
  unit,
  onChange,
  inputClass,
  muted,
  step = 1,
}: {
  label: string;
  value: number;
  unit: string;
  onChange: (value: number) => void;
  inputClass: string;
  muted: string;
  step?: number;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-[11px] font-medium">{label}</label>
      <div className="flex items-center gap-1.5">
        <input
          type="number"
          value={value}
          step={step}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${inputClass}`}
        />
        <span className={`min-w-[24px] text-[10px] ${muted}`}>{unit}</span>
      </div>
    </div>
  );
}

function SquareIcon() {
  return <span className="h-3.5 w-3.5 rounded-[3px] border border-[#10b981]" />;
}

function Card({
  title,
  icon,
  children,
  theme,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  theme: "dark" | "light";
}) {
  const sectionClass =
    theme === "dark"
      ? "bg-white/5 border-white/10"
      : "bg-[#f8fafc] border-[#e5e7eb]";

  return (
    <div>
      <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold">
        {icon}
        {title}
      </h3>
      <div className={`rounded-xl border p-3 ${sectionClass}`}>{children}</div>
    </div>
  );
}

function InfoLine({ label, value, muted }: { label: string; value: string; muted: string }) {
  return (
    <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
      <span className={muted}>{label}</span>
      <span className="truncate font-medium">{value}</span>
    </div>
  );
}

function InfoTile({ label, value, muted }: { label: string; value: string; muted: string }) {
  return (
    <div className="rounded-md bg-black/5 px-2 py-2 dark:bg-white/5">
      <div className={`mb-0.5 text-[10px] ${muted}`}>{label}</div>
      <div className="text-[11px] font-medium">{value}</div>
    </div>
  );
}

function NumberRow({
  label,
  value,
  unit,
  onChange,
  inputClass,
  muted,
  step = 1,
  disabled = false,
}: {
  label: string;
  value: number;
  unit: string;
  onChange: (value: number) => void;
  inputClass: string;
  muted: string;
  step?: number;
  disabled?: boolean;
}) {
  return (
    <div className={`mb-2.5 ${disabled ? "opacity-40" : ""}`}>
      <label className="mb-1 block text-[11px] font-medium">{label}</label>
      <div className="flex items-center gap-1.5">
        <input
          type="number"
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          disabled={disabled}
          className={`w-full rounded-md border px-2 py-1.5 text-xs outline-none ${inputClass}`}
        />
        <span className={`min-w-[24px] text-[10px] ${muted}`}>{unit}</span>
      </div>
    </div>
  );
}

function TextRow({
  label,
  value,
  onChange,
  inputClass,
  muted,
  suffix,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  inputClass: string;
  muted: string;
  suffix: string;
  disabled?: boolean;
}) {
  return (
    <div className={`mb-2.5 ${disabled ? "opacity-40" : ""}`}>
      <label className="mb-1 block text-[11px] font-medium">{label}</label>
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className={`w-full rounded-md border px-2 py-1.5 text-xs outline-none ${inputClass}`}
        />
        <span className={`min-w-[38px] text-[10px] ${muted}`}>{suffix}</span>
      </div>
    </div>
  );
}

function SelectRow({
  label,
  value,
  options,
  onChange,
  inputClass,
  disabled = false,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  inputClass: string;
  disabled?: boolean;
}) {
  return (
    <div className={`mb-2.5 ${disabled ? "opacity-40" : ""}`}>
      <label className="mb-1 block text-[11px] font-medium">{label}</label>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger className={`h-10 rounded-md px-2 py-1.5 text-xs shadow-none ${inputClass}`}>
          <SelectValue placeholder="请选择" />
        </SelectTrigger>
        <SelectContent className="max-h-[320px]">
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
  disabled = false,
  compact = false,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={`${compact ? "" : "mb-2.5"} flex items-center justify-between gap-2 ${disabled ? "opacity-40" : ""}`}>
      <span className={`${compact ? "text-xs" : "text-[11px]"} font-medium`}>{label}</span>
      <button
        type="button"
        onClick={() => !disabled && onChange(!checked)}
        className={`relative h-6 w-10 rounded-full transition-colors ${checked ? "bg-[#10b981]" : "bg-gray-300 dark:bg-slate-700"}`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-[18px]" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
  muted,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  muted: string;
}) {
  return (
    <div className="mb-2.5">
      <div className="mb-1 flex items-center justify-between text-[11px]">
        <span>{label}</span>
        <span className={muted}>{value.toFixed(2)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-[#10b981]"
      />
    </div>
  );
}

function ActionButton({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="rounded-md border border-[var(--border)] bg-[var(--btn-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--btn-text)] disabled:opacity-40"
    >
      {label}
    </button>
  );
}
