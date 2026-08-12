"use client";

import { Layers3 } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getTypeColor, getTypeLabel } from "@/lib/gcode-types";
import {
  Card,
  formatDuration,
  InfoTile,
  type SidebarPreviewPanelProps,
} from "@/components/studio-right-sidebar/shared";

export default function StudioRightSidebarPreviewPanel({
  c,
  sortedTypes,
}: SidebarPreviewPanelProps) {
  const ctx = useApp();

  return (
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
  );
}
