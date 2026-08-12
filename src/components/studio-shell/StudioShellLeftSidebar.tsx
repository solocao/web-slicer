"use client";

import * as THREE from "three";
import {
  Box,
  ChevronsUpDown,
  Circle,
  MoreHorizontal,
  Plus,
  Save,
  Sparkles,
  SquareStack,
  Trash2,
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import type { PlateLayout } from "@/lib/types";
import {
  platePreviewClass,
  platePreviewOverlayClass,
  PLATE_TYPES,
  type BuildPlateType,
  type PlateObjectSummary,
  type StudioThemeClasses,
} from "@/components/studio-shell/shared";

type StudioShellLeftSidebarProps = {
  t: StudioThemeClasses;
  theme: "dark" | "light";
  plates: {
    index: number;
    group: THREE.Group | null;
  }[];
  plateLayouts: Record<number, PlateLayout>;
  plateThumbs: Record<number, string>;
  filamentColors: string[];
  sliceParams: { filament: string };
  selectedMachineModel: string;
  machineGroups: [string, { name: string; nozzle: string }[]][];
  buildPlateType: BuildPlateType;
  currentPlate: number;
  currentPlateIndex: number | null | undefined;
  currentObjects: PlateObjectSummary[];
  isCurrentPlateEmpty: boolean;
  modelSizeText: string | null;
  bedWidth: number;
  bedDepth: number;
  printableHeight: number;
  handleMachineModelChange: (model: string) => void;
  setBuildPlateType: (type: BuildPlateType) => void;
  onSwitchPlate: (index: number) => void;
  onCreatePlate: () => void;
  onDeletePlate: (plateIdx: number) => void;
  onMoveObject: (objId: number, targetIdx: number) => void;
  onAutoArrange: () => void;
  onAddArray: (config?: { nx: number; ny: number; dx: number; dy: number }) => void;
  onMirrorPlate: () => void;
  onResetPlate: () => void;
  plateTransformSummary: {
    position: number[];
    rotation: number[];
    scale: number[];
  };
};

export default function StudioShellLeftSidebar({
  t,
  theme,
  plates,
  plateLayouts,
  plateThumbs,
  filamentColors,
  sliceParams,
  selectedMachineModel,
  machineGroups,
  buildPlateType,
  currentPlate,
  currentPlateIndex,
  currentObjects,
  isCurrentPlateEmpty,
  modelSizeText,
  bedWidth,
  bedDepth,
  printableHeight,
  handleMachineModelChange,
  setBuildPlateType,
  onSwitchPlate,
  onCreatePlate,
  onDeletePlate,
  onMoveObject,
  onAutoArrange,
  onAddArray,
  onMirrorPlate,
  onResetPlate,
  plateTransformSummary,
}: StudioShellLeftSidebarProps) {
  const selectedPlateType =
    PLATE_TYPES.find((item) => item.value === buildPlateType) || PLATE_TYPES[0];

  const plateFilamentSwatches: Record<number, string[]> = {};
  for (const plate of plates) {
    const usedColors: string[] = [];
    const seen = new Set<string>();
    if (!plate.group) {
      plateFilamentSwatches[plate.index] = usedColors;
      continue;
    }

    plate.group.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const extruder = Number(node.userData?.extruder);
      const color =
        Number.isFinite(extruder) && extruder > 0
          ? filamentColors[extruder - 1] || filamentColors[0] || "#d4a056"
          : null;
      if (!color || seen.has(color)) return;
      seen.add(color);
      usedColors.push(color);
    });

    if (usedColors.length === 0 && (plateLayouts[plate.index]?.instances.length || 0) > 0) {
      usedColors.push(filamentColors[0] || "#d4a056");
    }

    plateFilamentSwatches[plate.index] = usedColors.slice(0, 6);
  }

  return (
    <aside className={`flex w-[296px] shrink-0 flex-col border-r ${t.panel}`}>
      <div className="flex-1 overflow-y-auto p-3">
        <section className="mb-5">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-[12px] font-semibold">打印机</div>
            <button className={`rounded p-1 transition-colors ${t.hover}`} title="打印机设置">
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
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium">
                      {selectedMachineModel || "未选择打印机"}
                    </div>
                    <div className={`truncate text-[9px] ${t.muted}`}>
                      {selectedMachineModel
                        ? `${bedWidth} × ${bedDepth} × ${printableHeight} mm`
                        : "选择打印机型号"}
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

            <Select
              value={buildPlateType}
              onValueChange={(value) => setBuildPlateType(value as BuildPlateType)}
            >
              <SelectTrigger className={`h-auto rounded-lg border px-2.5 py-2.5 shadow-none ${t.panelAlt}`}>
                <div className="flex w-full items-center gap-2.5 pr-5 text-left">
                  <PlateTypePreview type={selectedPlateType.value} />
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium">
                      {selectedPlateType.label}
                    </div>
                    <div className={`truncate text-[9px] ${t.muted}`}>
                      {selectedPlateType.desc}
                    </div>
                  </div>
                </div>
              </SelectTrigger>
              <SelectContent className="max-h-[280px]">
                {PLATE_TYPES.map((item) => (
                  <SelectItem key={item.value} value={item.value} className="pl-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <PlateTypePreview type={item.value} />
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
              <span>{plates.length}</span>
              <ChevronsUpDown className="h-3 w-3" />
            </div>
          </div>
          <div className="space-y-1">
            {plates.map((plate, index) => {
              const layout = plateLayouts[plate.index];
              const isActive = index === currentPlate;
              const objectCount = layout?.instances.length || 0;
              const isEmpty = !layout || layout.instances.length === 0;
              const filamentSwatches = plateFilamentSwatches[plate.index] || [];

              return (
                <div
                  key={plate.index}
                  onClick={() => onSwitchPlate(index)}
                  className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 transition-colors ${
                    isActive ? "bg-[#10b981]/10 text-[#10b981]" : `${t.hover}`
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
                        <span className="truncate text-xs font-medium">
                          构建板 {plate.index} (Plate {plate.index})
                        </span>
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
              <button onClick={onCreatePlate} className={`rounded p-0.5 ${t.hover}`} title="添加构建板">
                <Plus className="h-3 w-3" />
              </button>
              <button
                onClick={() => currentPlateIndex != null && onDeletePlate(currentPlateIndex)}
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
            {filamentColors.map((color, index) => (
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
                      {sliceParams.filament || (index === 0 ? "PLA" : `耗材 ${index + 1}`)}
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
                <div
                  key={item.objId}
                  className={`rounded-xl border px-3 py-2.5 ${
                    idx === 0 ? "border-[#10b981]/30 bg-[#10b981]/8" : t.panelAlt
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex items-start gap-2">
                      <div className="mt-1 h-3 w-3 rounded-full bg-orange-500" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">
                          {currentObjects.length > 1 ? `对象 #${item.objId}` : "当前对象"}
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
                            onMoveObject(item.objId, target);
                            e.target.value = "";
                          }
                        }}
                        className={`w-[74px] rounded-md border px-1.5 py-1 text-[10px] ${t.input}`}
                      >
                        <option value="">移动</option>
                        {plates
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
              <Metric
                label="位置"
                value={`${plateTransformSummary.position[0].toFixed(2)}, ${plateTransformSummary.position[1].toFixed(2)}, ${plateTransformSummary.position[2].toFixed(2)}`}
              />
              <Metric
                label="旋转"
                value={`${plateTransformSummary.rotation[0]}, ${plateTransformSummary.rotation[1]}, ${plateTransformSummary.rotation[2]}`}
              />
              <Metric
                label="缩放"
                value={`${plateTransformSummary.scale[0]}, ${plateTransformSummary.scale[1]}, ${plateTransformSummary.scale[2]}`}
              />
            </div>
            <label className={`mt-3 flex items-center gap-2 text-[11px] ${t.muted}`}>
              <input type="checkbox" className="h-3.5 w-3.5 accent-[#10b981]" />
              等比例缩放
            </label>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                onClick={onAutoArrange}
                disabled={currentPlateIndex == null || isCurrentPlateEmpty}
                className={`rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-40 ${t.input}`}
              >
                自动排列
              </button>
              <button
                onClick={() => onAddArray()}
                disabled={currentPlateIndex == null || isCurrentPlateEmpty}
                className={`rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-40 ${t.input}`}
              >
                阵列复制
              </button>
              <button
                onClick={onMirrorPlate}
                disabled={currentPlateIndex == null || isCurrentPlateEmpty}
                className={`rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-40 ${t.input}`}
              >
                镜像
              </button>
              <button
                onClick={onResetPlate}
                disabled={currentPlateIndex == null}
                className={`rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-40 ${t.input}`}
              >
                重置
              </button>
            </div>
          </div>
        </section>
      </div>

      <div className={`flex items-center justify-between border-t px-3.5 py-2 text-[11px] ${theme === "dark" ? "border-white/10" : "border-[#e5e7eb]"}`}>
        <div className="flex min-w-0 items-center gap-2">
          <Circle className="h-2.5 w-2.5 fill-[#10b981] text-[#10b981]" />
          <span className="truncate font-medium">{selectedMachineModel || "未连接打印机"}</span>
          <span className={t.muted}>Online</span>
        </div>
        <div className={`font-mono ${t.muted}`}>
          {bedWidth} × {bedDepth} × {printableHeight} mm
        </div>
      </div>
    </aside>
  );
}

function PlateTypePreview({ type }: { type: BuildPlateType }) {
  return (
    <div className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-md border border-black/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] ${platePreviewClass(type)}`}>
      <div className={`absolute inset-0 ${platePreviewOverlayClass(type)}`} />
      <div className="absolute inset-[4px] rounded-[5px] border border-white/20" />
      <div className="absolute left-1/2 top-[3px] h-1.5 w-5 -translate-x-1/2 rounded-full bg-black/10" />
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
