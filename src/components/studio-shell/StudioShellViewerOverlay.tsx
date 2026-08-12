"use client";

import { useEffect, useRef, useState } from "react";
import {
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
type ArrayConfig = { nx: number; ny: number; dx: number; dy: number };
const DEFAULT_ARRAY_CONFIG: ArrayConfig = { nx: 2, ny: 1, dx: 10, dy: 0 };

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
  slicePercent: number;
  sliceProgress: string;
  fileSize: number;
  canUndo: boolean;
  canRedo: boolean;
  activeCenterTool: CenterTool;
  currentPlateIndex: number | null | undefined;
  isCurrentPlateEmpty: boolean;
  setActiveCenterTool: (tool: CenterTool) => void;
  onMirrorPlate: () => void;
  onAutoArrange: () => void;
  onResetPlate: () => void;
  onAddArray: (config?: ArrayConfig) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSlice: () => void;
  onDownloadGcode: () => void;
  onDownloadProject3mf: () => void;
  project3mfUrl: string | null;
  sliceDisabled: boolean;
  toolFeedback: string | null;
  arrayConfig: ArrayConfig;
  arrayBaseCount: number;
  onArrayConfigChange: (config: ArrayConfig) => void;
};

export default function StudioShellViewerOverlay({
  t,
  theme,
  viewMode,
  gcodePreview,
  slicePercent,
  sliceProgress,
  fileSize,
  canUndo,
  canRedo,
  activeCenterTool,
  currentPlateIndex,
  isCurrentPlateEmpty,
  setActiveCenterTool,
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
  toolFeedback,
  arrayConfig,
  arrayBaseCount,
  onArrayConfigChange,
}: StudioShellViewerOverlayProps) {
  const [arrayPanelOpen, setArrayPanelOpen] = useState(false);
  const [draftArrayConfig, setDraftArrayConfig] = useState(arrayConfig);
  const arrayPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDraftArrayConfig(arrayConfig);
  }, [arrayConfig]);

  useEffect(() => {
    if (!arrayPanelOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!arrayPanelRef.current?.contains(event.target as Node)) {
        setArrayPanelOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [arrayPanelOpen]);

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
                  tooltip: "移动 · 已实现",
                  icon: Move,
                  onClick: () => setActiveCenterTool("move"),
                  active: activeCenterTool === "move",
                  disabled: false,
                },
                {
                  key: "rotate" as const,
                  title: "旋转",
                  tooltip: "旋转 · 已实现",
                  icon: RotateCw,
                  onClick: () => setActiveCenterTool("rotate"),
                  active: activeCenterTool === "rotate",
                  disabled: false,
                },
                {
                  key: "scale" as const,
                  title: "缩放",
                  tooltip: "缩放 · 已实现",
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
                  tooltip: "镜像 · 已实现",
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
                  tooltip: "自动排列 · 已实现",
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
                  tooltip: "重置摆放 · 已实现",
                  icon: RotateCcw,
                  onClick: () => {
                    setActiveCenterTool("reset");
                    if (currentPlateIndex != null) onResetPlate();
                  },
                  active: activeCenterTool === "reset",
                  disabled: currentPlateIndex == null,
                },
              ].map(({ key, icon: Icon, ...item }) => (
                <ToolbarIconButton key={key} theme={theme} icon={Icon} {...item} />
              ))}

              <ToolbarArrayButton
                theme={theme}
                active={activeCenterTool === "array"}
                disabled={currentPlateIndex == null || isCurrentPlateEmpty}
                open={arrayPanelOpen}
                config={draftArrayConfig}
                baseCount={arrayBaseCount}
                panelRef={arrayPanelRef}
                onToggle={() => setArrayPanelOpen((open) => !open)}
                onChange={(key: keyof ArrayConfig, value: number) =>
                  setDraftArrayConfig((prev) => ({
                    ...prev,
                    [key]: key === "nx" || key === "ny" ? Math.max(1, Math.round(value)) : value,
                  }))
                }
                onReset={() => setDraftArrayConfig(DEFAULT_ARRAY_CONFIG)}
                onApply={() => {
                  const nextConfig = {
                    nx: Math.max(1, Math.round(draftArrayConfig.nx)),
                    ny: Math.max(1, Math.round(draftArrayConfig.ny)),
                    dx: Number.isFinite(draftArrayConfig.dx) ? draftArrayConfig.dx : 0,
                    dy: Number.isFinite(draftArrayConfig.dy) ? draftArrayConfig.dy : 0,
                  };
                  onArrayConfigChange(nextConfig);
                  setActiveCenterTool("array");
                  onAddArray(nextConfig);
                  setArrayPanelOpen(false);
                }}
              />

              <ToolbarDivider theme={theme} />

              <ToolbarIconButton
                key="measure"
                theme={theme}
                title="测量"
                tooltip="测量 · 已实现"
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
                tooltip="撤销 · 已实现"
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
                tooltip="重做 · 已实现"
                icon={Redo2}
                onClick={onRedo}
                active={false}
                disabled={!canRedo}
                useActiveStyle={false}
              />
            </div>

            {toolFeedback && (
              <div
                className={`rounded-full border px-3 py-1 text-[11px] font-medium shadow-sm ${
                  theme === "dark"
                    ? "border-slate-700 bg-slate-900 text-slate-100"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                {toolFeedback}
              </div>
            )}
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
          ) : gcodePreview && viewMode !== "gcode" ? (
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
          ) : viewMode !== "gcode" ? (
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
          ) : null}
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
  tooltip,
  icon: Icon,
  onClick,
  active,
  disabled,
  theme,
  useActiveStyle = true,
}: {
  title: string;
  tooltip: string;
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
    <div className="group relative shrink-0">
      <button
        onClick={onClick}
        disabled={disabled}
        aria-label={title}
        className={`shrink-0 rounded-xl p-2 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${stateClass}`}
      >
        <Icon className="h-4 w-4" />
      </button>

      <div
        className={`pointer-events-none absolute left-1/2 top-full z-20 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md border px-2.5 py-1 text-[11px] font-medium shadow-sm opacity-0 invisible transition-all duration-150 group-hover:visible group-hover:opacity-100 ${
          theme === "dark"
            ? "border-slate-700 bg-slate-900 text-slate-100"
            : "border-slate-200 bg-white text-slate-700"
        }`}
      >
        {tooltip}
      </div>
    </div>
  );
}

function ToolbarArrayButton({
  theme,
  active,
  disabled,
  open,
  config,
  baseCount,
  panelRef,
  onToggle,
  onChange,
  onReset,
  onApply,
}: {
  theme: StudioTheme;
  active: boolean;
  disabled: boolean;
  open: boolean;
  config: ArrayConfig;
  baseCount: number;
  panelRef: React.RefObject<HTMLDivElement | null>;
  onToggle: () => void;
  onChange: (key: keyof ArrayConfig, value: number) => void;
  onReset: () => void;
  onApply: () => void;
}) {
  const stateClass =
    active
      ? theme === "dark"
        ? "bg-white/15 text-[#10b981]"
        : "bg-[#10b981]/10 text-[#10b981]"
      : theme === "dark"
        ? "text-slate-300 hover:bg-white/5"
        : "text-gray-600 hover:bg-gray-100";
  const panelClass =
    theme === "dark"
      ? "border-slate-700 bg-slate-900 text-slate-100"
      : "border-slate-200 bg-white text-slate-700";
  const inputClass =
    theme === "dark"
      ? "border-slate-700 bg-slate-950 text-slate-100"
      : "border-slate-200 bg-white text-slate-700";
  const estimatedTotal = Math.max(1, baseCount) * Math.max(1, Math.round(config.nx)) * Math.max(1, Math.round(config.ny));
  const subtleText = theme === "dark" ? "text-slate-400" : "text-slate-500";

  return (
    <div ref={panelRef} className="relative shrink-0">
      <button
        onClick={onToggle}
        disabled={disabled}
        aria-label="阵列"
        className={`shrink-0 rounded-xl p-2 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${stateClass}`}
      >
        <SquareStack className="h-4 w-4" />
      </button>

      <div
        className={`pointer-events-none absolute left-1/2 top-full z-20 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md border px-2.5 py-1 text-[11px] font-medium shadow-sm transition-all duration-150 ${
          open ? "invisible opacity-0" : "visible opacity-100"
        } ${panelClass}`}
      >
        阵列复制 · 可配置
      </div>

      {open && (
        <div className={`absolute left-1/2 top-full z-30 mt-3 w-[220px] -translate-x-1/2 rounded-xl border p-3 shadow-xl ${panelClass}`}>
          <div className="mb-2 text-[12px] font-semibold">阵列设置</div>
          <div className="grid grid-cols-2 gap-2">
            <ArrayInput
              label="列数"
              value={config.nx}
              inputClass={inputClass}
              onChange={(value) => onChange("nx", value)}
            />
            <ArrayInput
              label="行数"
              value={config.ny}
              inputClass={inputClass}
              onChange={(value) => onChange("ny", value)}
            />
            <ArrayInput
              label="X 间距"
              value={config.dx}
              inputClass={inputClass}
              onChange={(value) => onChange("dx", value)}
            />
            <ArrayInput
              label="Y 间距"
              value={config.dy}
              inputClass={inputClass}
              onChange={(value) => onChange("dy", value)}
            />
          </div>
          <div className="mt-3 rounded-lg border border-slate-200/70 bg-slate-50/70 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-2 text-[10px]">
              <span className={subtleText}>单位：mm</span>
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                预估总数量：{estimatedTotal}
              </span>
            </div>
            <div className={`mt-1 text-[10px] ${subtleText}`}>
              当前盘 {Math.max(1, baseCount)} 个实例 x {Math.max(1, Math.round(config.nx))} 列 x {Math.max(1, Math.round(config.ny))} 行
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onReset}
              className={`rounded-lg border px-3 py-1.5 text-[11px] font-medium transition-colors ${inputClass}`}
            >
              恢复默认
            </button>
            <button
              type="button"
              onClick={onApply}
              className="rounded-lg bg-[#10b981] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#059669]"
            >
              生成阵列
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ArrayInput({
  label,
  value,
  inputClass,
  onChange,
}: {
  label: string;
  value: number;
  inputClass: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[10px] font-medium text-slate-500">{label}</span>
      <input
        type="number"
        value={Number.isFinite(value) ? value : 0}
        onChange={(event) => onChange(event.target.value === "" ? 0 : Number(event.target.value))}
        className={`h-8 rounded-lg border px-2 text-[12px] font-medium outline-none ${inputClass}`}
      />
    </label>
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
