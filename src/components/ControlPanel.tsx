"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { getTypeColor, getTypeLabel, type TypeStats } from "@/lib/gcode-types";
import { SUPPORT_TYPES, SURFACE_PATTERNS, INFILL_PATTERNS } from "@/lib/types";
import ErrorDialog from "./ErrorDialog";

export default function ControlPanel() {
  const ctx = useApp();
  const profiles = ctx.profiles;
  const [errorDialogOpen, setErrorDialogOpen] = useState(false);

  // Group machines by printer_model for a two-level selector
  const machineGroups = useMemo(() => {
    if (!profiles) return [];
    const map = new Map<string, { name: string; nozzle: string }[]>();
    for (const m of profiles.machines) {
      const model = m.printer_model || m.name;
      const nozzle = m.nozzle_diameter?.[0] || "0.4";
      if (!map.has(model)) map.set(model, []);
      map.get(model)!.push({ name: m.name, nozzle });
    }
    // Sort groups alphabetically
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [profiles]);

  return (
    <div className="p-4 overflow-y-auto bg-[var(--panel-bg)] border-l border-[var(--border)] h-full">
      {/* Display toggles */}
      <h3 className="text-xs uppercase tracking-wider text-[var(--text-secondary)] mb-3 font-medium">
        显示
      </h3>

      <div className="flex items-center justify-between py-3 border-b border-[var(--border)]">
        <label className="text-[13px]">显示热床</label>
        <Toggle on={ctx.showBed} onClick={ctx.toggleBed} />
      </div>
      <div className="flex items-center justify-between py-3 border-b border-[var(--border)]">
        <label className="text-[13px]">显示网格</label>
        <Toggle on={ctx.showGrid} onClick={ctx.toggleGrid} />
      </div>
      <div className="flex items-center justify-between py-3 border-b border-[var(--border)]">
        <label className="text-[13px]">自动旋转</label>
        <Toggle on={ctx.autoRotate} onClick={ctx.toggleAutoRotate} />
      </div>
      <div className="flex items-center justify-between py-3 border-b border-[var(--border)]">
        <label className="text-[13px]">重置相机</label>
        <button
          onClick={ctx.resetCamera}
          className="px-3 py-1.5 bg-[var(--primary)] text-[var(--primary-text)] rounded-md text-[11px] font-medium"
        >
          重置
        </button>
      </div>

      {/* Lighting */}
      <h3 className="text-xs uppercase tracking-wider text-[var(--text-secondary)] mt-6 mb-3 font-medium">
        光照
      </h3>
      <LightSlider
        label="环境光"
        value={ctx.lightValues.ambient}
        min={0}
        max={2}
        step={0.01}
        onChange={(v) => ctx.updateLight("ambient", v)}
      />
      <LightSlider
        label="主光源"
        value={ctx.lightValues.key}
        min={0}
        max={3}
        step={0.01}
        onChange={(v) => ctx.updateLight("key", v)}
      />
      <LightSlider
        label="补光"
        value={ctx.lightValues.fill}
        min={0}
        max={3}
        step={0.01}
        onChange={(v) => ctx.updateLight("fill", v)}
      />
      <LightSlider
        label="背光"
        value={ctx.lightValues.back}
        min={0}
        max={3}
        step={0.01}
        onChange={(v) => ctx.updateLight("back", v)}
      />
      <div className="text-right mt-1">
        <button
          onClick={ctx.resetLight}
          className="text-[11px] text-[var(--primary)] cursor-pointer hover:underline"
        >
          重置光照
        </button>
      </div>

      {/* Filament colors */}
      {ctx.filamentColors.length > 0 && (
        <>
          <h3 className="text-xs uppercase tracking-wider text-[var(--text-secondary)] mt-6 mb-3 font-medium">
            耗材颜色
          </h3>
          {ctx.filamentColors.map((color, i) => (
            <div key={i} className="flex items-center gap-2.5 py-2 border-b border-[var(--border)]">
              <span
                className="w-6 h-6 rounded border border-white/12 inline-block shrink-0"
                style={{ background: color }}
              />
              <span className="flex-1 text-[12px]">料槽 {i + 1}</span>
              <span className="text-[11px] text-[var(--text-secondary)]">{color.toUpperCase()}</span>
            </div>
          ))}
        </>
      )}

      {/* Printer (OrcaSlicer style) */}
      <h3 className="text-xs uppercase tracking-wider text-[var(--text-secondary)] mt-6 mb-3 font-medium">
        打印机
      </h3>
      <div
        className="rounded-lg border border-[var(--border)] mb-4 overflow-hidden"
        style={{ background: "var(--surface-hover, rgba(128,128,128,0.06))" }}
      >
        <div className="flex items-center gap-2 px-3 pt-2.5 pb-1.5">
          {/* Printer icon */}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="shrink-0 opacity-70">
            <rect x="4" y="3" width="16" height="12" rx="1.5" />
            <path d="M8 3v12M16 3v12" />
            <path d="M9 19h6M12 15v4" />
          </svg>
          <select
            value={ctx.sliceParams.machine}
            onChange={(e) => ctx.setSliceParam("machine", e.target.value)}
            className="flex-1 min-w-0 bg-transparent text-[13px] font-medium cursor-pointer focus:outline-none"
          >
            <option value="">-- 选择打印机 --</option>
            {machineGroups.map(([model, variants]) => {
              if (variants.length <= 1) {
                const v = variants[0];
                return (
                  <option key={v.name} value={v.name}>
                    {model}
                  </option>
                );
              }
              return (
                <optgroup key={model} label={model}>
                  {variants.map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.nozzle}mm 喷嘴
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
        </div>
        {ctx.selectedMachine && (
          <div className="flex items-center gap-1.5 px-3 pb-2.5 text-[11px] text-[var(--text-secondary)]">
            <span className="inline-block px-1.5 py-0.5 rounded bg-[var(--badge-bg)] text-[var(--badge-text)]">
              {ctx.selectedMachine.nozzle_diameter[0] || "0.4"}mm 喷嘴
            </span>
            <span className="inline-block px-1.5 py-0.5 rounded bg-[var(--badge-bg)] text-[var(--badge-text)]">
              {ctx.bedWidth}×{ctx.bedDepth}×{ctx.printableHeight}mm
            </span>
          </div>
        )}
      </div>

      {/* Process selector */}
      <div className="mb-3">
        <label className="text-[11px] text-[var(--text-secondary)] block mb-1">
          工艺（层高）
          {ctx.compatibleProcesses.length > 0 && (
            <span className="ml-1 text-[10px] opacity-60">({ctx.compatibleProcesses.length})</span>
          )}
        </label>
        <select
          value={ctx.sliceParams.process}
          onChange={(e) => ctx.setSliceParam("process", e.target.value)}
          disabled={!ctx.sliceParams.machine || ctx.compatibleProcesses.length === 0}
          className="w-full bg-[var(--btn-bg)] border border-[var(--border)] text-[var(--btn-text)] rounded-md text-[12px] px-2 py-2 cursor-pointer focus:outline-none focus:border-[var(--primary)] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <option value="">
            {ctx.sliceParams.machine ? "-- 选择工艺 --" : "请先选择机型"}
          </option>
          {ctx.compatibleProcesses.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      {/* Filament selector */}
      <div className="mb-3">
        <label className="text-[11px] text-[var(--text-secondary)] block mb-1">
          耗材
          {ctx.compatibleFilaments.length > 0 && (
            <span className="ml-1 text-[10px] opacity-60">({ctx.compatibleFilaments.length})</span>
          )}
        </label>
        <select
          value={ctx.sliceParams.filament}
          onChange={(e) => ctx.setSliceParam("filament", e.target.value)}
          disabled={!ctx.sliceParams.machine || ctx.compatibleFilaments.length === 0}
          className="w-full bg-[var(--btn-bg)] border border-[var(--border)] text-[var(--btn-text)] rounded-md text-[12px] px-2 py-2 cursor-pointer focus:outline-none focus:border-[var(--primary)] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <option value="">
            {ctx.sliceParams.machine ? "-- 选择耗材 --" : "请先选择机型"}
          </option>
          {ctx.compatibleFilaments.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      {/* Model info (from OrcaSlicer --info) */}
      {ctx.modelInfo && <ModelInfoSection />}

      {/* Process presets */}
      <PresetSection />

      {/* Process detail tabs (OrcaSlicer style) */}
      <ProcessTabs />

      {/* Slice button */}
      <button
        onClick={ctx.doSlice}
        disabled={
          !ctx.sliceEnabled ||
          !ctx.sliceParams.machine ||
          !ctx.sliceParams.process ||
          !ctx.sliceParams.filament
        }
        className="w-full py-2.5 bg-[var(--primary)] text-[var(--primary-text)] rounded-lg text-[13px] font-medium transition-opacity disabled:opacity-40 disabled:cursor-not-allowed hover:brightness-110"
      >
        {ctx.slicePercent > 0 && ctx.slicePercent < 100 ? "切片中…" : "开始切片"}
      </button>

      {/* Progress */}
      {(ctx.slicePercent > 0 || ctx.sliceError) && (
        <div className="mt-2 text-[12px]">
          {ctx.sliceError ? (
            <div className="p-2.5 rounded-md" style={{ background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.25)" }}>
              <div className="text-[12px] text-red-500 font-medium mb-1">切片失败</div>
              <div className="text-[11px] text-[var(--text-secondary)] leading-snug line-clamp-2 mb-2">
                {ctx.sliceError}
              </div>
              <button
                onClick={() => setErrorDialogOpen(true)}
                className="text-[11px] font-medium px-2.5 py-1 rounded transition-colors"
                style={{ background: "rgba(220,38,38,0.12)", color: "#ef4444" }}
              >
                查看详情
              </button>
            </div>
          ) : (
            <>
              <div className="h-1 bg-[var(--border)] rounded overflow-hidden mb-1">
                <div
                  className="h-full bg-[var(--primary)] transition-all duration-300"
                  style={{ width: `${ctx.slicePercent}%` }}
                />
              </div>
              <div className="text-[var(--text-secondary)]">{ctx.sliceProgress}</div>
            </>
          )}
        </div>
      )}

      {/* Download */}
      {ctx.sliceResultUrl && (
        <div className="space-y-2">
          <button
            onClick={ctx.downloadGcode}
            className="w-full py-2.5 bg-[var(--btn-bg)] text-[var(--btn-text)] rounded-lg text-[13px] hover:bg-[var(--btn-hover)] transition-colors"
          >
            下载 G-code
          </button>

          {/* Export row: project 3MF / STL / all gcode */}
          <div className="grid grid-cols-3 gap-1.5">
            {ctx.project3mfUrl && (
              <button
                onClick={ctx.downloadProject3mf}
                title="导出含 G-code 的 3MF 工程文件"
                className="py-1.5 bg-[var(--btn-bg)] text-[var(--btn-text)] rounded-md text-[11px] hover:bg-[var(--btn-hover)] transition-colors"
              >
                3MF 工程
              </button>
            )}
            {ctx.currentFile && (
              <button
                onClick={ctx.downloadStl}
                title="导出当前模型为 STL"
                className="py-1.5 bg-[var(--btn-bg)] text-[var(--btn-text)] rounded-md text-[11px] hover:bg-[var(--btn-hover)] transition-colors"
              >
                导出 STL
              </button>
            )}
            {(ctx.gcodeList && ctx.gcodeList.length > 1) && (
              <button
                onClick={ctx.downloadAllGcode}
                title={`打包全部 ${ctx.gcodeList.length} 个 G-code 为 ZIP`}
                className="py-1.5 bg-[var(--btn-bg)] text-[var(--btn-text)] rounded-md text-[11px] hover:bg-[var(--btn-hover)] transition-colors"
              >
                ZIP ({ctx.gcodeList.length}盘)
              </button>
            )}
          </div>

          {/* View mode toggle */}
          {ctx.gcodePreview && (
            <div className="flex rounded-lg overflow-hidden border border-[var(--border)]">
              <button
                onClick={() => ctx.setViewMode("model")}
                className={`flex-1 py-2 text-[12px] font-medium transition-colors ${
                  ctx.viewMode === "model"
                    ? "bg-[var(--primary)] text-[var(--primary-text)]"
                    : "bg-[var(--btn-bg)] text-[var(--btn-text)]"
                }`}
              >
                模型
              </button>
              <button
                onClick={() => ctx.setViewMode("gcode")}
                className={`flex-1 py-2 text-[12px] font-medium transition-colors ${
                  ctx.viewMode === "gcode"
                    ? "bg-[var(--primary)] text-[var(--primary-text)]"
                    : "bg-[var(--btn-bg)] text-[var(--btn-text)]"
                }`}
              >
                路径预览
              </button>
            </div>
          )}
        </div>
      )}

      {/* G-code layer controls */}
      {ctx.viewMode === "gcode" && ctx.gcodePreview && (
        <GCodeControls />
      )}

      {/* About */}
      <h3 className="text-xs uppercase tracking-wider text-[var(--text-secondary)] mt-6 mb-3 font-medium">
        关于
      </h3>
      <div className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
        Next.js 全栈应用：JSZip 解压 → DOMParser 解析 3MF XML → Three.js + WebGL 渲染。
        切片由 OrcaSlicer CLI 驱动。请先选择机型 → 工艺 → 耗材，然后点击"开始切片"。
      </div>

      <ErrorDialog
        open={errorDialogOpen}
        title="切片错误详情"
        message={ctx.sliceError || ""}
        onClose={() => setErrorDialogOpen(false)}
      />
    </div>
  );
}

/* ---- G-code layer & type controls ---- */
function GCodeControls() {
  const ctx = useApp();
  const preview = ctx.gcodePreview;
  if (!preview) return null;

  const maxLayer = preview.totalLayers - 1;

  // Sort types by time descending for the stats table
  const sortedTypes = [...preview.allTypes].sort((a, b) => {
    const ta = preview.stats[b]?.time || 0;
    const tb = preview.stats[a]?.time || 0;
    return ta - tb;
  });

  const totalTime = preview.totalTime;
  const totalMass = preview.totalMass;
  const totalLength = Object.values(preview.stats).reduce((s, x) => s + x.length, 0);

  return (
    <>
      <h3 className="text-xs uppercase tracking-wider text-[var(--text-secondary)] mt-6 mb-3 font-medium">
        分层预览
      </h3>

      {/* Layer slider */}
      <div className="mb-3">
        <div className="flex items-center justify-between mb-1">
          <label className="text-[11px] text-[var(--text-secondary)]">当前层</label>
          <span className="text-[11px] font-medium">
            {ctx.gcodeLayerIndex < 0 ? "全部" : `${ctx.gcodeLayerIndex + 1} / ${preview.totalLayers}`}
          </span>
        </div>
        <input
          type="range"
          min={-1}
          max={maxLayer}
          value={ctx.gcodeLayerIndex}
          onChange={(e) => ctx.setGcodeLayerIndex(parseInt(e.target.value))}
          className="w-full h-1 rounded-sm bg-[var(--border)] cursor-pointer appearance-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[var(--primary)] [&::-webkit-slider-thumb]:cursor-pointer"
        />
        <div className="flex justify-between text-[10px] text-[var(--text-secondary)] mt-0.5">
          <span>全部</span>
          <span>第 {preview.totalLayers} 层</span>
        </div>
      </div>

      {/* Z height / layer time */}
      {ctx.gcodeLayerIndex >= 0 && preview.layers[ctx.gcodeLayerIndex] && (
        <div className="flex justify-between text-[11px] text-[var(--text-secondary)] mb-3">
          <span>Z: {preview.layers[ctx.gcodeLayerIndex].z.toFixed(2)} mm</span>
          <span>{formatDuration(preview.layers[ctx.gcodeLayerIndex].time)}</span>
        </div>
      )}

      {/* Global summary */}
      <div className="rounded-lg p-3 mb-4" style={{ background: "var(--surface-hover, rgba(128,128,128,0.08))" }}>
        <div className="grid grid-cols-2 gap-y-2 text-[11px]">
          <div>
            <div className="text-[var(--text-secondary)]">总耗时</div>
            <div className="font-medium">{formatDuration(totalTime)}</div>
          </div>
          <div>
            <div className="text-[var(--text-secondary)]">总耗材</div>
            <div className="font-medium">{totalMass.toFixed(2)} g</div>
          </div>
          <div>
            <div className="text-[var(--text-secondary)]">总长度</div>
            <div className="font-medium">{(totalLength / 1000).toFixed(2)} m</div>
          </div>
          <div>
            <div className="text-[var(--text-secondary)]">总层数</div>
            <div className="font-medium">{preview.totalLayers} 层</div>
          </div>
        </div>
      </div>

      {/* Type toggles + stats */}
      <h3 className="text-xs uppercase tracking-wider text-[var(--text-secondary)] mb-3 font-medium">
        走线类型
      </h3>
      <div className="space-y-1">
        {sortedTypes.map((type) => {
          const colorHex = getTypeColor(type);
          const label = getTypeLabel(type);
          const visible = ctx.gcodeVisibleTypes.has(type);
          const stats = preview.stats[type] || { length: 0, extrusion: 0, time: 0, mass: 0 };
          const pct = totalTime > 0 ? (stats.time / totalTime) * 100 : 0;
          return (
            <div
              key={type}
              className="rounded px-1.5 py-1.5 cursor-pointer hover:bg-[var(--surface-hover)] transition-colors"
              onClick={() => ctx.toggleGcodeType(type)}
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/20"
                  style={{ background: colorHex, opacity: visible ? 1 : 0.2 }}
                />
                <span
                  className="flex-1 text-[12px] font-medium"
                  style={{ opacity: visible ? 1 : 0.35 }}
                >
                  {label}
                </span>
                <span className="text-[10px] text-[var(--text-secondary)] w-10 text-right">
                  {pct.toFixed(1)}%
                </span>
                <span
                  className="text-[10px] w-8 text-right"
                  style={{ opacity: visible ? 0.7 : 0.25 }}
                >
                  {visible ? "显示" : "隐藏"}
                </span>
              </div>
              <div
                className="grid grid-cols-3 gap-1 mt-1 text-[10px] text-[var(--text-secondary)] pl-4.5"
                style={{ opacity: visible ? 1 : 0.35 }}
              >
                <span>{formatDuration(stats.time)}</span>
                <span>{(stats.length / 1000).toFixed(2)} m</span>
                <span>{stats.mass.toFixed(2)} g</span>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function formatDuration(seconds: number): string {
  if (!isFinite(seconds) || seconds <= 0) return "0s";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

/* ---- Search aliases: Chinese label -> OrcaSlicer keys (for parameter search) ---- */
const SEARCH_ALIAS: Record<string, string> = {
  层高: "layer_height",
  首层层高: "initial_layer_print_height initial",
  线宽: "line_width",
  外墙线宽: "outer_wall_line_width wall",
  内墙线宽: "inner_wall_line_width wall",
  顶面线宽: "top_surface_line_width top surface",
  填充线宽: "sparse_infill_line_width infill",
  打印速度: "print_speed speed",
  外墙速度: "outer_wall_speed speed wall",
  内墙速度: "inner_wall_speed speed wall",
  顶面速度: "top_surface_speed speed top",
  填充速度: "sparse_infill_speed speed infill",
  空驶速度: "travel_speed travel",
  热床温度: "bed_temperature temp",
  喷嘴温度: "nozzle_temperature temperature temp",
  墙层数: "wall_loops wall",
  顶部壳体层数: "top_shell_layers shell top",
  顶部壳体厚度: "top_shell_thickness shell",
  顶面密度: "top_shell_density density",
  顶面图案: "top_surface_pattern pattern",
  底部壳体层数: "bottom_shell_layers shell bottom",
  底部壳体厚度: "bottom_shell_thickness shell",
  底面密度: "bottom_shell_density density",
  底面图案: "bottom_surface_pattern pattern",
  稀疏填充密度: "sparse_infill_density infill density",
  填充多线: "infill_every_layers infill",
  稀疏填充图案: "sparse_infill_pattern pattern infill",
  内部实心填充图案: "internal_solid_infill_pattern pattern infill solid",
  开启支撑: "enable_support support",
  类型: "support_type type support",
  阈值角度: "support_threshold_angle angle",
  阈值支撑比例: "support_threshold_overlap overlap",
  仅在打印板生成: "support_on_build_plate_only plate",
};
function searchTextFor(label: string, unit = ""): string {
  return `${label} ${unit} ${SEARCH_ALIAS[label] || ""}`.toLowerCase();
}

/* ---- Model info (OrcaSlicer --info) ---- */
function ModelInfoSection() {
  const ctx = useApp();
  const m = ctx.modelInfo;
  if (!m) return null;
  return (
    <>
      <h3 className="text-xs uppercase tracking-wider text-[var(--text-secondary)] mt-6 mb-3 font-medium">
        模型信息
      </h3>
      <div className="rounded-lg border border-[var(--border)] px-3 py-2 mb-4" style={{ background: "var(--surface-hover, rgba(128,128,128,0.06))" }}>
        <div className="grid grid-cols-3 gap-y-1.5 text-[11px]">
          <div><span className="text-[var(--text-secondary)]">尺寸: </span>{m.sizeX.toFixed(1)}×{m.sizeY.toFixed(1)}×{m.sizeZ.toFixed(1)} mm</div>
          <div><span className="text-[var(--text-secondary)]">三角面: </span>{m.facets}</div>
          <div><span className="text-[var(--text-secondary)]">体积: </span>{(m.volume / 1000).toFixed(2)} cm³</div>
          <div className="col-span-3">
            <span className="text-[var(--text-secondary)]">流形: </span>
            <span style={{ color: m.manifold ? "var(--color-success, #34c759)" : "#e5484d" }}>
              {m.manifold ? "是" : "否（建议修复后再打印）"}
            </span>
          </div>
        </div>
      </div>
    </>
  );
}

/* ---- Process presets (save / load / import / export) ---- */
function PresetSection() {
  const ctx = useApp();
  const [name, setName] = useState("");
  const [selected, setSelected] = useState("");
  const names = Object.keys(ctx.presets);

  return (
    <>
      <h3 className="text-xs uppercase tracking-wider text-[var(--text-secondary)] mt-5 mb-2 font-medium">
        工艺预设
      </h3>
      <div className="rounded-lg border border-[var(--border)] px-3 py-2.5 mb-4 space-y-2" style={{ background: "var(--surface-hover, rgba(128,128,128,0.06))" }}>
        {/* Save */}
        <div className="flex gap-1.5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="预设名称"
            className="flex-1 min-w-0 bg-[var(--btn-bg)] border border-[var(--border)] rounded px-2 py-1.5 text-[12px] focus:outline-none focus:border-[var(--primary)]"
          />
          <button
            onClick={() => { ctx.savePreset(name); setName(""); }}
            className="px-2.5 py-1.5 bg-[var(--primary)] text-[var(--primary-text)] rounded-md text-[11px] font-medium whitespace-nowrap"
          >
            保存当前
          </button>
        </div>
        {/* Load / manage */}
        {names.length > 0 && (
          <>
            <div className="flex gap-1.5">
              <select
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
                className="flex-1 min-w-0 bg-[var(--btn-bg)] border border-[var(--border)] rounded px-2 py-1.5 text-[12px] cursor-pointer focus:outline-none"
              >
                <option value="">-- 选择预设 --</option>
                {names.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
              <button
                onClick={() => selected && ctx.loadPreset(selected)}
                className="px-2.5 py-1.5 bg-[var(--btn-bg)] text-[var(--btn-text)] rounded-md text-[11px] whitespace-nowrap hover:bg-[var(--btn-hover)]"
              >
                应用
              </button>
              <button
                onClick={() => selected && ctx.exportPreset(selected)}
                title="导出为 JSON 分享"
                className="px-2.5 py-1.5 bg-[var(--btn-bg)] text-[var(--btn-text)] rounded-md text-[11px] whitespace-nowrap hover:bg-[var(--btn-hover)]"
              >
                导出
              </button>
              <button
                onClick={() => selected && ctx.deletePreset(selected)}
                title="删除预设"
                className="px-2.5 py-1.5 bg-[var(--btn-bg)] text-[#e5484d] rounded-md text-[11px] whitespace-nowrap hover:bg-[var(--btn-hover)]"
              >
                删除
              </button>
            </div>
          </>
        )}
        {/* Import */}
        <label className="flex items-center justify-center gap-1 py-1.5 rounded-md border border-dashed border-[var(--border)] text-[11px] text-[var(--text-secondary)] cursor-pointer hover:bg-[var(--surface-hover)]">
          导入预设 JSON
          <input
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const reader = new FileReader();
              reader.onload = () => {
                const ok = ctx.importPreset(String(reader.result || ""));
                if (!ok) alert("预设文件格式无效");
              };
              reader.readAsText(f);
              e.target.value = "";
            }}
          />
        </label>
      </div>
    </>
  );
}

/* ---- Process detail tabs (OrcaSlicer style) ---- */
function ProcessTabs() {
  type Tab = "quality" | "strength" | "support";
  const [tab, setTab] = useState<Tab>("quality");
  const [search, setSearch] = useState("");
  const wrapRef = useRef<HTMLDivElement>(null);

  const tabs: { id: Tab; label: string }[] = [
    { id: "quality", label: "质量" },
    { id: "strength", label: "强度" },
    { id: "support", label: "支撑" },
  ];

  // Filter parameter rows by search query (works across all tabs)
  useEffect(() => {
    const root = wrapRef.current;
    if (!root) return;
    const q = search.trim().toLowerCase();
    let visibleCount = 0;
    root.querySelectorAll<HTMLElement>("[data-search]").forEach((el) => {
      const hay = (el.getAttribute("data-search") || "").toLowerCase();
      const show = !q || hay.includes(q);
      el.style.display = show ? "" : "none";
      if (show && q) visibleCount++;
    });
    const counter = root.querySelector<HTMLElement>("[data-search-count]");
    if (counter) counter.textContent = q ? `匹配 ${visibleCount} 项` : "";
  }, [search, tab]);

  const searching = search.trim().length > 0;

  return (
    <>
      <h3 className="text-xs uppercase tracking-wider text-[var(--text-secondary)] mt-5 mb-2 font-medium">
        工艺参数
      </h3>
      {/* Search */}
      <div className="relative mb-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索参数… 如 层高 / 墙 / 填充 / speed"
          className="w-full bg-[var(--btn-bg)] border border-[var(--border)] text-[var(--btn-text)] rounded-md text-[12px] pl-7 pr-2 py-1.5 focus:outline-none focus:border-[var(--primary)]"
        />
        <svg
          className="absolute left-2 top-1/2 -translate-y-1/2 opacity-50"
          width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-4.3-4.3" />
        </svg>
        <span data-search-count className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[var(--text-secondary)] pointer-events-none" />
      </div>

      {/* Tab headers */}
      {!searching && (
        <div className="flex border-b border-[var(--border)] mb-3">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`relative px-4 py-2 text-[13px] font-medium transition-colors ${
                tab === t.id
                  ? "text-[var(--primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text)]"
              }`}
            >
              {t.label}
              {tab === t.id && (
                <span
                  className="absolute left-0 right-0 bottom-[-1px] h-0.5 bg-[var(--primary)]"
                  style={{ borderRadius: 1 }}
                />
              )}
            </button>
          ))}
        </div>
      )}

      <div ref={wrapRef}>
        {searching ? (
          <>
            <QualitySection />
            <StrengthSection />
            <SupportSection />
          </>
        ) : tab === "quality" ? (
          <QualitySection />
        ) : tab === "strength" ? (
          <StrengthSection />
        ) : (
          <SupportSection />
        )}
      </div>
    </>
  );
}

/* ---- Quality section (OrcaSlicer quality tab) ---- */
function QualitySection() {
  const ctx = useApp();
  const q = ctx.quality;

  const num = (
    label: string,
    value: number,
    onChange: (n: number) => void,
    unit: string,
    min = 0,
    max = 500,
    step = 0.01
  ) => (
    <div className="flex items-center justify-between gap-2 py-2.5 border-b border-[var(--border)] last:border-b-0" data-search={searchTextFor(label, unit)}>
      <label className="text-[13px] shrink-0">{label}</label>
      <div className="flex items-center gap-1">
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          className="w-[110px] bg-[var(--btn-bg)] border border-[var(--border)] text-[var(--btn-text)] rounded-md text-[12px] px-2 py-1.5 text-right focus:outline-none focus:border-[var(--primary)]"
        />
        <span className="text-[11px] text-[var(--text-secondary)] w-8">{unit}</span>
      </div>
    </div>
  );

  const groupBlock = (title: string, children: React.ReactNode) => (
    <div className="mb-4">
      <div className="flex items-center gap-1.5 mb-2">
        <span className="inline-block w-3 h-3 rounded-sm" style={{ background: "var(--primary)", opacity: 0.7 }} />
        <span className="text-[13px] font-semibold">{title}</span>
      </div>
      <div
        className="rounded-lg border border-[var(--border)] px-3 py-1"
        style={{ background: "var(--surface-hover, rgba(128,128,128,0.06))" }}
      >
        {children}
      </div>
    </div>
  );

  return (
    <>
      {groupBlock(
        "层高",
        <>
          {num("层高", q.layerHeight, (n) => ctx.setQuality({ layerHeight: n }), "mm", 0.04, 0.6, 0.01)}
          {num("首层层高", q.initialLayerHeight, (n) => ctx.setQuality({ initialLayerHeight: n }), "mm", 0.04, 0.6, 0.01)}
        </>
      )}
      {groupBlock(
        "线宽",
        <>
          {num("线宽", q.lineWidth, (n) => ctx.setQuality({ lineWidth: n }), "mm", 0.1, 1, 0.01)}
          {num("外墙线宽", q.outerWallLineWidth, (n) => ctx.setQuality({ outerWallLineWidth: n }), "mm", 0.1, 1, 0.01)}
          {num("内墙线宽", q.innerWallLineWidth, (n) => ctx.setQuality({ innerWallLineWidth: n }), "mm", 0.1, 1, 0.01)}
          {num("顶面线宽", q.topSurfaceLineWidth, (n) => ctx.setQuality({ topSurfaceLineWidth: n }), "mm", 0.1, 1, 0.01)}
          {num("填充线宽", q.infillLineWidth, (n) => ctx.setQuality({ infillLineWidth: n }), "mm", 0.1, 1, 0.01)}
        </>
      )}
      {groupBlock(
        "速度",
        <>
          {num("打印速度", q.printSpeed, (n) => ctx.setQuality({ printSpeed: n }), "mm/s", 1, 600)}
          {num("外墙速度", q.outerWallSpeed, (n) => ctx.setQuality({ outerWallSpeed: n }), "mm/s", 1, 600)}
          {num("内墙速度", q.innerWallSpeed, (n) => ctx.setQuality({ innerWallSpeed: n }), "mm/s", 1, 600)}
          {num("顶面速度", q.topSurfaceSpeed, (n) => ctx.setQuality({ topSurfaceSpeed: n }), "mm/s", 1, 600)}
          {num("填充速度", q.infillSpeed, (n) => ctx.setQuality({ infillSpeed: n }), "mm/s", 1, 600)}
          {num("空驶速度", q.travelSpeed, (n) => ctx.setQuality({ travelSpeed: n }), "mm/s", 1, 600)}
        </>
      )}
      {groupBlock(
        "温度",
        <>
          {num("热床温度", q.bedTemperature, (n) => ctx.setQuality({ bedTemperature: n }), "°C", 0, 150)}
          {num("喷嘴温度", q.nozzleTemperature, (n) => ctx.setQuality({ nozzleTemperature: n }), "°C", 100, 320)}
        </>
      )}
    </>
  );
}

/* ---- Strength section (OrcaSlicer strength tab) ---- */
function StrengthSection() {
  const ctx = useApp();
  const s = ctx.strength;

  // Helpers
  const numField = (
    label: string,
    value: number,
    onChange: (n: number) => void,
    unit: string,
    min = 0,
    max = 100,
    step = 1
  ) => (
    <div className="flex items-center justify-between gap-2 py-2.5 border-b border-[var(--border)] last:border-b-0" data-search={searchTextFor(label, unit)}>
      <label className="text-[13px] shrink-0">{label}</label>
      <div className="flex items-center gap-1">
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          className="w-[110px] bg-[var(--btn-bg)] border border-[var(--border)] text-[var(--btn-text)] rounded-md text-[12px] px-2 py-1.5 text-right focus:outline-none focus:border-[var(--primary)]"
        />
        <span className="text-[11px] text-[var(--text-secondary)] w-6">{unit}</span>
      </div>
    </div>
  );

  const patternSelect = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    options: { value: string; label: string }[]
  ) => (
    <div className="flex items-center justify-between gap-2 py-2.5 border-b border-[var(--border)] last:border-b-0" data-search={searchTextFor(label, "pattern")}>
      <label className="text-[13px] shrink-0">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-[130px] bg-[var(--btn-bg)] border border-[var(--border)] text-[var(--btn-text)] rounded-md text-[12px] px-2 py-1.5 cursor-pointer focus:outline-none focus:border-[var(--primary)]"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );

  const groupBlock = (icon: string, title: string, children: React.ReactNode) => (
    <div className="mb-4">
      <div className="flex items-center gap-1.5 mb-2">
        <span className="inline-block w-3 h-3 rounded-sm" style={{ background: "var(--primary)", opacity: 0.7 }} />
        <span className="text-[13px] font-semibold">{title}</span>
      </div>
      <div
        className="rounded-lg border border-[var(--border)] px-3 py-1"
        style={{ background: "var(--surface-hover, rgba(128,128,128,0.06))" }}
      >
        {children}
      </div>
    </div>
  );

  return (
    <>
      {/* Walls */}
      {groupBlock("▮", "墙", numField("墙层数", s.wallLoops, (n) => ctx.setStrength({ wallLoops: Math.max(0, Math.round(n)) }), "层", 0, 20))}

      {/* Top / bottom shell */}
      {groupBlock(
        "▮",
        "顶部/底部外壳",
        <>
          {numField("顶部壳体层数", s.topShellLayers, (n) => ctx.setStrength({ topShellLayers: Math.max(0, Math.round(n)) }), "层", 0, 50)}
          {numField("顶部壳体厚度", s.topShellThickness, (n) => ctx.setStrength({ topShellThickness: Math.max(0, n) }), "mm", 0, 50, 0.1)}
          {numField("顶面密度", s.topShellDensity ?? 100, (n) => ctx.setStrength({ topShellDensity: n }), "%", 0, 100, 5)}
          {patternSelect("顶面图案", s.topSurfacePattern, (v) => ctx.setStrength({ topSurfacePattern: v }), SURFACE_PATTERNS)}
          {numField("底部壳体层数", s.bottomShellLayers, (n) => ctx.setStrength({ bottomShellLayers: Math.max(0, Math.round(n)) }), "层", 0, 50)}
          {numField("底部壳体厚度", s.bottomShellThickness, (n) => ctx.setStrength({ bottomShellThickness: Math.max(0, n) }), "mm", 0, 50, 0.1)}
          {numField("底面密度", s.bottomShellDensity ?? 100, (n) => ctx.setStrength({ bottomShellDensity: n }), "%", 0, 100, 5)}
          {patternSelect("底面图案", s.bottomSurfacePattern, (v) => ctx.setStrength({ bottomSurfacePattern: v }), SURFACE_PATTERNS)}
        </>
      )}

      {/* Infill */}
      {groupBlock(
        "▮",
        "填充",
        <>
          <div className="flex items-center justify-between gap-2 py-2.5 border-b border-[var(--border)]" data-search={searchTextFor("稀疏填充密度", "%")}>
            <label className="text-[13px] shrink-0">稀疏填充密度</label>
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={s.sparseInfillDensity}
                onChange={(e) => ctx.setStrength({ sparseInfillDensity: e.target.value })}
                placeholder="15%"
                className="w-[110px] bg-[var(--btn-bg)] border border-[var(--border)] text-[var(--btn-text)] rounded-md text-[12px] px-2 py-1.5 text-right focus:outline-none focus:border-[var(--primary)]"
              />
              <span className="text-[11px] text-[var(--text-secondary)] w-6">%</span>
            </div>
          </div>
          {numField("填充多线", s.infillEveryLayers, (n) => ctx.setStrength({ infillEveryLayers: Math.max(1, Math.round(n)) }), "层", 1, 20)}
          {patternSelect("稀疏填充图案", s.sparseInfillPattern, (v) => ctx.setStrength({ sparseInfillPattern: v }), INFILL_PATTERNS)}
          {patternSelect("内部实心填充图案", s.internalSolidInfillPattern, (v) => ctx.setStrength({ internalSolidInfillPattern: v }), INFILL_PATTERNS)}
        </>
      )}
    </>
  );
}

/* ---- Support section (OrcaSlicer style) ---- */
function SupportSection() {
  const ctx = useApp();
  const s = ctx.support;
  const disabled = !s.enabled;

  return (
    <>
      <h3 className="text-xs uppercase tracking-wider text-[var(--text-secondary)] mt-5 mb-3 font-medium flex items-center gap-1.5">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="opacity-70">
          <path d="M4 21V8l6-4 6 4v13" />
          <path d="M4 21h16" />
        </svg>
        支撑
      </h3>

      <div
        className="rounded-lg border border-[var(--border)] px-3 py-1 mb-4"
        style={{ background: "var(--surface-hover, rgba(128,128,128,0.06))" }}
      >
        {/* Enable toggle */}
        <div className="flex items-center justify-between py-2.5 border-b border-[var(--border)]" data-search={searchTextFor("开启支撑")}>
          <label className="text-[13px]">开启支撑</label>
          <Toggle on={s.enabled} onClick={() => ctx.setSupport({ enabled: !s.enabled })} />
        </div>

        {/* Type */}
        <div className={`flex items-center justify-between gap-2 py-2.5 border-b border-[var(--border)] ${disabled ? "opacity-40 pointer-events-none" : ""}`} data-search={searchTextFor("类型")}>
          <label className="text-[13px] shrink-0">类型</label>
          <select
            value={s.type}
            onChange={(e) => ctx.setSupport({ type: e.target.value })}
            disabled={disabled}
            className="w-[150px] bg-[var(--btn-bg)] border border-[var(--border)] text-[var(--btn-text)] rounded-md text-[12px] px-2 py-1.5 cursor-pointer focus:outline-none focus:border-[var(--primary)]"
          >
            {SUPPORT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        {/* Threshold angle */}
        <div className={`flex items-center justify-between gap-2 py-2.5 border-b border-[var(--border)] ${disabled ? "opacity-40 pointer-events-none" : ""}`} data-search={searchTextFor("阈值角度")}>
          <label className="text-[13px] shrink-0">阈值角度</label>
          <div className="flex items-center gap-1">
            <input
              type="number"
              min={0}
              max={90}
              step={1}
              value={s.thresholdAngle}
              onChange={(e) =>
                ctx.setSupport({ thresholdAngle: Math.max(0, Math.min(90, parseFloat(e.target.value) || 0)) })
              }
              disabled={disabled}
              className="w-[110px] bg-[var(--btn-bg)] border border-[var(--border)] text-[var(--btn-text)] rounded-md text-[12px] px-2 py-1.5 text-right focus:outline-none focus:border-[var(--primary)]"
            />
            <span className="text-[11px] text-[var(--text-secondary)] w-3">°</span>
          </div>
        </div>

        {/* Threshold overlap */}
        <div className={`flex items-center justify-between gap-2 py-2.5 border-b border-[var(--border)] ${disabled ? "opacity-40 pointer-events-none" : ""}`} data-search={searchTextFor("阈值支撑比例")}>
          <label className="text-[13px] shrink-0">阈值支撑比例</label>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={s.thresholdOverlap}
              onChange={(e) => ctx.setSupport({ thresholdOverlap: e.target.value })}
              disabled={disabled}
              placeholder="50%"
              className="w-[80px] bg-[var(--btn-bg)] border border-[var(--border)] text-[var(--btn-text)] rounded-md text-[12px] px-2 py-1.5 text-right focus:outline-none focus:border-[var(--primary)]"
            />
            <span className="text-[10px] text-[var(--text-secondary)]">mm 或 %</span>
          </div>
        </div>

        {/* Build plate only */}
        <div className={`flex items-center justify-between py-2.5 ${disabled ? "opacity-40 pointer-events-none" : ""}`} data-search={searchTextFor("仅在打印板生成")}>
          <label className="text-[13px]">仅在打印板生成</label>
          <input
            type="checkbox"
            checked={s.onBuildPlateOnly}
            onChange={(e) => ctx.setSupport({ onBuildPlateOnly: e.target.checked })}
            disabled={disabled}
            className="w-4 h-4 accent-[var(--primary)] cursor-pointer"
          />
        </div>
      </div>
    </>
  );
}

/* ---- Toggle switch ---- */
function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <div
      onClick={onClick}
      className={`relative w-10 h-[22px] rounded-full cursor-pointer shrink-0 transition-colors ${
        on ? "bg-[#34c759]" : "bg-[var(--toggle-off)]"
      }`}
    >
      <div
        className={`absolute top-0.5 w-[18px] h-[18px] bg-white rounded-full shadow-md transition-transform ${
          on ? "translate-x-[18px]" : "translate-x-0.5"
        }`}
      />
    </div>
  );
}

/* ---- Light slider ---- */
function LightSlider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="py-2 border-b border-[var(--border)]">
      <div className="flex items-center justify-between mb-1">
        <label className="text-[13px]">{label}</label>
        <span className="text-[11px] text-[var(--text-secondary)] min-w-[32px] text-right">
          {value.toFixed(2)}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1 rounded-sm bg-[var(--border)] cursor-pointer appearance-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[var(--primary)] [&::-webkit-slider-thumb]:cursor-pointer"
      />
    </div>
  );
}
