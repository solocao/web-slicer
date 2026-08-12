"use client";

import { CheckSquare2, Layers3, Package2, ScanSearch, SquareStack } from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  PLATE_TYPES,
  formatDuration,
  type BuildPlateType,
  type PlateObjectSummary,
  type StudioThemeClasses,
} from "@/components/studio-shell/shared";

type StudioShellPreviewSidebarProps = {
  t: StudioThemeClasses;
  theme: "dark" | "light";
  selectedMachineModel: string;
  buildPlateType: BuildPlateType;
  currentPlateLabel: string;
  currentObjects: PlateObjectSummary[];
  modelSizeText: string | null;
  totalTime: number;
  totalMass: number;
  filamentLengthM: number;
  filamentCost: number;
  typeRows: {
    type: string;
    label: string;
    color: string;
    time: number;
    percentage: number;
    length: number;
    mass: number;
    visible: boolean;
  }[];
};

export default function StudioShellPreviewSidebar({
  t,
  theme,
  selectedMachineModel,
  buildPlateType,
  currentPlateLabel,
  currentObjects,
  modelSizeText,
  totalTime,
  totalMass,
  filamentLengthM,
  filamentCost,
  typeRows,
}: StudioShellPreviewSidebarProps) {
  const ctx = useApp();
  const plateType = PLATE_TYPES.find((item) => item.value === buildPlateType) || PLATE_TYPES[0];

  return (
    <aside className={`flex w-[296px] shrink-0 flex-col border-r ${t.panel}`}>
      <div className="flex-1 overflow-y-auto p-3">
        <section className={`mb-4 rounded-xl border p-3 ${t.panelAlt}`}>
          <div className="mb-2 flex items-center gap-2">
            <Package2 className="h-4 w-4 text-[#10b981]" />
            <div className="text-[12px] font-semibold">打印机</div>
          </div>
          <div className="truncate text-[13px] font-medium">{selectedMachineModel || "未选择打印机"}</div>
          <div className={`mt-1 text-[10px] ${t.muted}`}>{plateType.label} / 0.4 喷嘴</div>
        </section>

        <section className={`mb-4 rounded-xl border p-3 ${t.panelAlt}`}>
          <div className="mb-2 flex items-center justify-between">
            <div className="text-[12px] font-semibold">模型列表</div>
            <button className={`rounded p-0.5 ${t.hover}`} title="定位当前构建板">
              <ScanSearch className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mb-2 flex items-center gap-2 text-[11px] font-medium">
            <SquareStack className="h-3.5 w-3.5 text-[#10b981]" />
            <span>{currentPlateLabel}</span>
          </div>
          <div className="space-y-1.5">
            {currentObjects.length === 0 ? (
              <div className={`rounded-lg border px-2.5 py-2 text-[11px] ${t.input} ${t.muted}`}>
                当前构建板无可预览对象
              </div>
            ) : (
              currentObjects.map((item) => (
                <div key={item.objId} className={`rounded-lg border px-2.5 py-2 ${t.input}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-medium">
                        {currentObjects.length > 1 ? `对象 #${item.objId}` : "当前对象"}
                      </div>
                      <div className={`truncate text-[10px] ${t.muted}`}>
                        {item.count > 1 ? `实例 ${item.count}` : modelSizeText || "单实例"}
                      </div>
                    </div>
                    <CheckSquare2 className="h-3.5 w-3.5 text-[#10b981]" />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className={`mb-4 rounded-xl border p-3 ${t.panelAlt}`}>
          <div className="mb-3 flex items-center gap-2">
            <Layers3 className="h-4 w-4 text-[#10b981]" />
            <div className="text-[12px] font-semibold">G-code 预览</div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <StatTile label="打印时间" value={formatDuration(totalTime)} muted={t.muted} />
            <StatTile label="耗材重量" value={`${totalMass.toFixed(2)} g`} muted={t.muted} />
            <StatTile label="耗材长度" value={`${filamentLengthM.toFixed(2)} m`} muted={t.muted} />
            <StatTile label="耗材成本" value={filamentCost.toFixed(2)} muted={t.muted} />
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button className="rounded-md bg-[#10b981] px-3 py-1.5 text-[11px] font-semibold text-white">
              颜色显示
            </button>
            <button className={`rounded-md border px-3 py-1.5 text-[11px] font-medium ${t.input}`}>
              G-Code
            </button>
          </div>

          <div className="mt-3 overflow-hidden rounded-lg border">
            <div className={`grid grid-cols-[minmax(0,1.3fr)_58px_52px_52px_44px_24px] gap-2 px-2.5 py-2 text-[10px] font-semibold ${theme === "dark" ? "bg-white/5" : "bg-[#f8fafc]"}`}>
              <span>走线类型</span>
              <span className="text-right">时间</span>
              <span className="text-right">百分比</span>
              <span className="text-right">长度</span>
              <span className="text-right">重量</span>
              <span className="text-center" />
            </div>
            <div className="max-h-[320px] overflow-y-auto custom-scrollbar">
              {typeRows.map((row) => (
                <button
                  key={row.type}
                  onClick={() => ctx.toggleGcodeType(row.type)}
                  className={`grid w-full grid-cols-[minmax(0,1.3fr)_58px_52px_52px_44px_24px] gap-2 border-t px-2.5 py-1.5 text-[10px] text-left transition-colors ${t.hover}`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: row.color, opacity: row.visible ? 1 : 0.3 }} />
                    <span className={`truncate ${row.visible ? "" : "opacity-45"}`}>{row.label}</span>
                  </span>
                  <span className="text-right font-mono">{formatDuration(row.time)}</span>
                  <span className="text-right font-mono">{row.percentage.toFixed(1)}%</span>
                  <span className="text-right font-mono">{formatLength(row.length)}</span>
                  <span className="text-right font-mono">{row.mass.toFixed(2)}g</span>
                  <span className="flex items-center justify-center">
                    <span className={`h-3 w-3 rounded-[3px] border ${row.visible ? "border-[#10b981] bg-[#10b981]" : "border-gray-300 bg-transparent"}`} />
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      <div className={`flex items-center justify-between border-t px-3.5 py-2 text-[11px] ${theme === "dark" ? "border-white/10" : "border-[#e5e7eb]"}`}>
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#10b981]" />
          <span className="truncate font-medium">{selectedMachineModel || "未连接打印机"}</span>
        </div>
        <div className={t.muted}>Preview</div>
      </div>
    </aside>
  );
}

function StatTile({
  label,
  value,
  muted,
}: {
  label: string;
  value: string;
  muted: string;
}) {
  return (
    <div className="rounded-lg bg-black/5 px-2.5 py-2 dark:bg-white/5">
      <div className={`mb-1 text-[10px] ${muted}`}>{label}</div>
      <div className="text-[11px] font-semibold">{value}</div>
    </div>
  );
}

function formatLength(lengthMm: number) {
  if (lengthMm >= 1000) return `${(lengthMm / 1000).toFixed(2)}m`;
  return `${lengthMm.toFixed(0)}mm`;
}
