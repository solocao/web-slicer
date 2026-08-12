"use client";

import {
  ChevronDown,
  ChevronUp,
  Clock3,
  Cpu,
  Download,
  FlipHorizontal2,
  Grid3X3,
  Layers3,
  Maximize2,
  Move,
  Package2,
  Redo2,
  RotateCcw,
  RotateCw,
  Ruler,
  Sparkles,
  SquareStack,
  Undo2,
} from "lucide-react";
import { formatBytes, formatDuration, type StudioTheme, type StudioThemeClasses } from "@/components/studio-shell/shared";

type CenterTool = "move" | "rotate" | "scale" | "mirror" | "arrange" | "reset" | "array" | "measure";

type StudioShellViewerOverlayProps = {
  t: StudioThemeClasses;
  theme: StudioTheme;
  viewMode: "model" | "gcode";
  gcodePreview: {
    totalLayers: number;
    totalTime: number;
    totalMass: number;
    layers: { z: number; time: number }[];
  } | null;
  gcodeLayerIndex: number;
  slicePercent: number;
  sliceProgress: string;
  fileSize: number;
  canUndo: boolean;
  canRedo: boolean;
  activeCenterTool: CenterTool;
  currentPlateIndex: number | null | undefined;
  isCurrentPlateEmpty: boolean;
  setActiveCenterTool: (tool: CenterTool) => void;
  setGcodeLayerIndex: (index: number) => void;
  onMirrorPlate: () => void;
  onAutoArrange: () => void;
  onResetPlate: () => void;
  onAddArray: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onSlice: () => void;
  onDownloadGcode: () => void;
  onDownloadProject3mf: () => void;
  project3mfUrl: string | null;
  sliceDisabled: boolean;
};

export default function StudioShellViewerOverlay({
  t,
  theme,
  viewMode,
  gcodePreview,
  gcodeLayerIndex,
  slicePercent,
  sliceProgress,
  fileSize,
  canUndo,
  canRedo,
  activeCenterTool,
  currentPlateIndex,
  isCurrentPlateEmpty,
  setActiveCenterTool,
  setGcodeLayerIndex,
  onMirrorPlate,
  onAutoArrange,
  onResetPlate,
  onAddArray,
  onUndo,
  onRedo,
  onSlice,
  onDownloadGcode,
  onDownloadProject3mf,
  project3mfUrl,
  sliceDisabled,
}: StudioShellViewerOverlayProps) {
  const totalLayers = gcodePreview?.totalLayers || 0;
  const activeLayerDisplay =
    gcodeLayerIndex < 0 ? "全部" : `${gcodeLayerIndex + 1} / ${totalLayers}`;

  return (
    <>
      {viewMode !== "gcode" && (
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
              ].map(({ key, icon: Icon, ...item }) => (
                <ToolbarIconButton key={key} theme={theme} icon={Icon} {...item} />
              ))}

              <ToolbarDivider theme={theme} />

              {[
                {
                  key: "mirror" as const,
                  title: "镜像",
                  icon: FlipHorizontal2,
                  onClick: () => {
                    setActiveCenterTool("mirror");
                    if (currentPlateIndex != null) onMirrorPlate();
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
                    if (currentPlateIndex != null) onAutoArrange();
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
                    if (currentPlateIndex != null) onResetPlate();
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
                    if (currentPlateIndex != null) onAddArray();
                  },
                  active: activeCenterTool === "array",
                  disabled: currentPlateIndex == null || isCurrentPlateEmpty,
                },
              ].map(({ key, icon: Icon, ...item }) => (
                <ToolbarIconButton key={key} theme={theme} icon={Icon} {...item} />
              ))}

              <ToolbarDivider theme={theme} />

              <ToolbarIconButton
                key="measure"
                theme={theme}
                title="测量"
                icon={Ruler}
                onClick={() => setActiveCenterTool("measure")}
                active={activeCenterTool === "measure"}
                disabled={false}
              />

              <ToolbarDivider theme={theme} />

              <ToolbarIconButton
                key="undo"
                theme={theme}
                title="撤销"
                icon={Undo2}
                onClick={onUndo}
                active={false}
                disabled={!canUndo}
                useActiveStyle={false}
              />
              <ToolbarIconButton
                key="redo"
                theme={theme}
                title="重做"
                icon={Redo2}
                onClick={onRedo}
                active={false}
                disabled={!canRedo}
                useActiveStyle={false}
              />
            </div>
          </div>
        </div>
      )}

      {viewMode === "gcode" && gcodePreview && (
        <div className={`absolute right-4 top-20 bottom-24 z-[15] w-16 rounded-2xl border p-2 shadow-2xl backdrop-blur ${t.panel}`}>
          <div className="flex h-full flex-col items-center justify-between">
            <div className="text-center">
              <div className="text-[10px] font-bold text-[#10b981]">
                {gcodeLayerIndex < 0
                  ? "ALL"
                  : `${gcodePreview.layers[gcodeLayerIndex]?.z.toFixed(2) || "0.00"}mm`}
              </div>
              <div className={`text-[9px] ${t.muted}`}>{activeLayerDisplay}</div>
            </div>

            <button
              onClick={() =>
                setGcodeLayerIndex(
                  Math.min(totalLayers - 1, gcodeLayerIndex < 0 ? 0 : gcodeLayerIndex + 1)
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
                value={gcodeLayerIndex}
                onChange={(e) => setGcodeLayerIndex(Number(e.target.value))}
                className="h-44 w-44 -rotate-90 accent-[#10b981]"
              />
            </div>

            <button
              onClick={() => setGcodeLayerIndex(Math.max(-1, gcodeLayerIndex - 1))}
              className={`rounded-lg p-1 ${t.hover}`}
            >
              <ChevronDown className="h-4 w-4" />
            </button>

            <div className={`w-full border-t pt-2 text-center text-[10px] ${t.muted}`}>
              {formatDuration(
                gcodeLayerIndex >= 0
                  ? gcodePreview.layers[gcodeLayerIndex]?.time || 0
                  : gcodePreview.totalTime
              )}
            </div>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-4 left-1/2 z-[15] w-[min(780px,calc(100%-2rem))] -translate-x-1/2">
        <div className={`pointer-events-auto rounded-2xl border px-4 py-2.5 shadow-xl backdrop-blur-2xl ${t.panel}`}>
          {slicePercent > 0 && slicePercent < 100 ? (
            <div className="flex items-center gap-3">
              <Cpu className="h-4 w-4 shrink-0 animate-spin text-[#10b981]" />
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#10b981]">{sliceProgress || "切片中..."}</span>
                  <span className="font-mono">{slicePercent}%</span>
                </div>
                <div className={`h-1 overflow-hidden rounded-full ${t.panelSoft}`}>
                  <div
                    className="h-full bg-[#10b981] transition-all"
                    style={{ width: `${slicePercent}%` }}
                  />
                </div>
              </div>
            </div>
          ) : gcodePreview ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
                <BottomStat
                  icon={<Clock3 className="h-3.5 w-3.5" />}
                  label="打印时间"
                  value={formatDuration(gcodePreview.totalTime)}
                  tone="text-[#10b981]"
                  theme={theme}
                />
                <BottomStat
                  icon={<Layers3 className="h-3.5 w-3.5" />}
                  label="总层数"
                  value={`${gcodePreview.totalLayers} 层`}
                  tone="text-blue-500"
                  theme={theme}
                />
                <BottomStat
                  icon={<Package2 className="h-3.5 w-3.5" />}
                  label="耗材重量"
                  value={`${gcodePreview.totalMass.toFixed(2)} g`}
                  tone="text-purple-500"
                  theme={theme}
                />
                <BottomStat
                  icon={<Download className="h-3.5 w-3.5" />}
                  label="文件体积"
                  value={formatBytes(fileSize)}
                  tone="text-amber-500"
                  theme={theme}
                />
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  onClick={onSlice}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${t.hover}`}
                >
                  重新切片
                </button>
                <button
                  onClick={onDownloadGcode}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${t.hover}`}
                >
                  导出 G-code
                </button>
                {project3mfUrl && (
                  <button
                    onClick={onDownloadProject3mf}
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
                onClick={onSlice}
                disabled={sliceDisabled}
                className="rounded-lg bg-[#10b981] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#059669] disabled:cursor-not-allowed disabled:opacity-50"
              >
                开始切片
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function ToolbarDivider({ theme }: { theme: StudioTheme }) {
  return (
    <div className={`mx-1 h-8 w-px shrink-0 ${theme === "dark" ? "bg-white/10" : "bg-[#d1d5db]"}`} />
  );
}

function ToolbarIconButton({
  title,
  icon: Icon,
  onClick,
  active,
  disabled,
  theme,
  useActiveStyle = true,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  active: boolean;
  disabled: boolean;
  theme: StudioTheme;
  useActiveStyle?: boolean;
}) {
  const stateClass =
    active && useActiveStyle
      ? theme === "dark"
        ? "bg-white/15 text-[#10b981]"
        : "bg-[#10b981]/10 text-[#10b981]"
      : theme === "dark"
        ? "text-slate-300 hover:bg-white/5"
        : "text-gray-600 hover:bg-gray-100";

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`shrink-0 rounded-xl p-2 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${stateClass}`}
    >
      <Icon className="h-4 w-4" />
    </button>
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
  theme: StudioTheme;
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
