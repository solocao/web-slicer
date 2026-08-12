"use client";

import { CheckSquare2, ScanSearch, SquareStack } from "lucide-react";
import { type PlateObjectSummary, type StudioThemeClasses } from "@/components/studio-shell/shared";
import { PREVIEW_FLOAT_PANEL } from "./shared";

type ModelListPanelProps = {
  t: StudioThemeClasses;
  currentPlateLabel: string;
  currentObjects: PlateObjectSummary[];
  modelSizeText: string | null;
};

export function ModelListPanel({
  t,
  currentPlateLabel,
  currentObjects,
  modelSizeText,
}: ModelListPanelProps) {
  return (
    <section className={`${PREVIEW_FLOAT_PANEL} w-[272px]`}>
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
  );
}
