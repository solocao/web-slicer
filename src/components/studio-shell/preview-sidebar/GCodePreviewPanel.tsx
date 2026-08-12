"use client";

import { Layers3 } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { formatDuration, type StudioThemeClasses } from "@/components/studio-shell/shared";
import { PREVIEW_FLOAT_PANEL } from "./shared";

type GCodePreviewPanelProps = {
  t: StudioThemeClasses;
  theme: "dark" | "light";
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
  className?: string;
};

export function GCodePreviewPanel({
  t,
  theme,
  totalTime,
  totalMass,
  filamentLengthM,
  filamentCost,
  typeRows,
  className,
}: GCodePreviewPanelProps) {
  const ctx = useApp();

  return (
    <section className={`${PREVIEW_FLOAT_PANEL} ${className ?? ""}`}>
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
        <div
          className={`grid grid-cols-[minmax(88px,1.45fr)_62px_58px_66px_56px_22px] gap-1.5 px-2.5 py-1.5 text-[9px] font-semibold ${
            theme === "dark" ? "bg-white/5" : "bg-[#f8fafc]"
          }`}
        >
          <span>走线类型</span>
          <span className="text-right">时间</span>
          <span className="text-right">百分比</span>
          <span className="text-right">长度</span>
          <span className="text-right">重量</span>
          <span className="text-center" />
        </div>
        <div className="max-h-[320px] overflow-auto custom-scrollbar">
          {typeRows.map((row) => (
            <button
              key={row.type}
              onClick={() => ctx.toggleGcodeType(row.type)}
              className={`grid w-full grid-cols-[minmax(88px,1.45fr)_62px_58px_66px_56px_22px] gap-1.5 border-t px-2.5 py-1.25 text-[9px] text-left transition-colors ${t.hover}`}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                  style={{ backgroundColor: row.color, opacity: row.visible ? 1 : 0.3 }}
                />
                <span className={`truncate ${row.visible ? "" : "opacity-45"}`}>{row.label}</span>
              </span>
              <span className="text-right font-mono">{formatDuration(row.time)}</span>
              <span className="text-right font-mono">{row.percentage.toFixed(1)}%</span>
              <span className="text-right font-mono">{formatLength(row.length)}</span>
              <span className="text-right font-mono">{row.mass.toFixed(2)}g</span>
              <span className="flex items-center justify-center">
                <span
                  className={`h-2.5 w-2.5 rounded-[2px] border ${
                    row.visible ? "border-[#10b981] bg-[#10b981]" : "border-gray-300 bg-transparent"
                  }`}
                />
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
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
