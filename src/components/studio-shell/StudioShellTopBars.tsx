"use client";

import { Activity, Cpu, FileUp, FolderOpen, Moon, Sparkles, Sun } from "lucide-react";
import type { StudioThemeClasses, StudioTheme, PlateObjectSummary } from "@/components/studio-shell/shared";

type StudioShellTopBarsProps = {
  t: StudioThemeClasses;
  theme: StudioTheme;
  viewMode: "model" | "gcode";
  canPreview: boolean;
  currentFileName: string | null;
  currentPlateLabel: string;
  currentObjects: PlateObjectSummary[];
  slicePercent: number;
  sliceEnabled: boolean;
  currentFileLoaded: boolean;
  hasMachine: boolean;
  hasProcess: boolean;
  hasFilament: boolean;
  onSwitchViewMode: (mode: "model" | "gcode") => void;
  onOpenFile: () => void;
  onToggleTheme: () => void;
  onSlice: () => void;
};

export default function StudioShellTopBars({
  t,
  theme,
  viewMode,
  canPreview,
  currentFileName,
  currentPlateLabel,
  currentObjects,
  slicePercent,
  sliceEnabled,
  currentFileLoaded,
  hasMachine,
  hasProcess,
  hasFilament,
  onSwitchViewMode,
  onOpenFile,
  onToggleTheme,
  onSlice,
}: StudioShellTopBarsProps) {
  const sliceDisabled = !sliceEnabled || !currentFileLoaded || !hasMachine || !hasProcess || !hasFilament;

  return (
    <>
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
                onClick={() => onSwitchViewMode("model")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === "model" ? t.tabActive : t.tabIdle
                }`}
              >
                准备
              </button>
              <button
                onClick={() => canPreview && onSwitchViewMode("gcode")}
                disabled={!canPreview}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                  viewMode === "gcode" ? t.tabActive : t.tabIdle
                }`}
              >
                预览
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={onOpenFile}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${t.hover}`}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">打开</span>
            </button>

            <button
              onClick={onToggleTheme}
              className={`rounded-md p-1.5 transition-colors ${t.hover}`}
              title={theme === "dark" ? "切换浅色模式" : "切换深色模式"}
            >
              {theme === "dark" ? (
                <Sun className="h-3.5 w-3.5 text-yellow-400" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-slate-500" />
              )}
            </button>

            <button
              onClick={onSlice}
              disabled={sliceDisabled}
              className="flex items-center gap-1.5 rounded-md bg-[#10b981] px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#059669] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{slicePercent > 0 && slicePercent < 100 ? "切片中" : "切片"}</span>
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
            onClick={onOpenFile}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#10b981] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#059669]"
          >
            <FileUp className="h-3.5 w-3.5" />
            导入 3D 模型
          </button>
        </div>

        <div className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center">
          <div className={`pointer-events-auto hidden min-w-[240px] max-w-[min(560px,calc(100vw-26rem))] items-center gap-2 rounded-xl border px-3 py-1.5 text-[11px] shadow-sm md:flex ${t.panel}`}>
            <span className="truncate font-medium">{currentFileName || "未载入模型"}</span>
            <span className={t.subtle}>{currentPlateLabel}</span>
            <span className={t.subtle}>对象 {currentObjects.length}</span>
          </div>
        </div>

        <div className="ml-auto w-[120px]" />
      </div>
    </>
  );
}
