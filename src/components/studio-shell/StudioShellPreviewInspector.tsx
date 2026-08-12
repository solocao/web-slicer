"use client";

import { Check, Palette, Route, ScanLine } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { type StudioThemeClasses } from "@/components/studio-shell/shared";

type StudioShellPreviewInspectorProps = {
  c: StudioThemeClasses;
  currentLayerIndex: number;
  currentLayerZ: number;
  totalLayers: number;
  showToolpath: boolean;
  setShowToolpath: (value: boolean) => void;
  showNozzle: boolean;
  setShowNozzle: (value: boolean) => void;
  travelVisible: boolean;
  toggleTravel: () => void;
  colorMode: "toolpath";
  setColorMode: (value: "toolpath") => void;
  typeRows: {
    type: string;
    label: string;
    color: string;
    visible: boolean;
  }[];
  setLayerIndex: (index: number) => void;
};

export default function StudioShellPreviewInspector({
  c,
  currentLayerIndex,
  currentLayerZ,
  totalLayers,
  showToolpath,
  setShowToolpath,
  showNozzle,
  setShowNozzle,
  travelVisible,
  toggleTravel,
  colorMode,
  setColorMode,
  typeRows,
  setLayerIndex,
}: StudioShellPreviewInspectorProps) {
  const ctx = useApp();

  return (
    <aside className={`flex h-full w-[308px] shrink-0 flex-col border-l ${c.panel}`}>
      <div className="flex-1 overflow-y-auto p-4">
        <section className={`mb-4 rounded-2xl border p-3 ${c.panelAlt}`}>
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold">
            <ScanLine className="h-4 w-4 text-[#10b981]" />
            层高 (mm)
          </div>
          <div className={`mb-3 w-[74px] rounded-md border px-3 py-2 text-sm font-semibold ${c.input}`}>
            {currentLayerZ.toFixed(2)}
          </div>

          <div className="flex items-center justify-center">
            <div className="relative flex h-[260px] items-center">
              <input
                type="range"
                min={0}
                max={Math.max(totalLayers - 1, 0)}
                value={Math.max(currentLayerIndex, 0)}
                onChange={(e) => setLayerIndex(Number(e.target.value))}
                className="h-[260px] w-[260px] -rotate-90 accent-[#10b981]"
              />
              <div className={`pointer-events-none absolute left-1/2 top-1 -translate-x-1/2 text-[10px] font-mono ${c.muted}`}>
                {totalLayers}
              </div>
              <div className={`pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 text-[10px] font-mono ${c.muted}`}>
                {Math.max(currentLayerIndex + 1, 1)}
              </div>
            </div>
          </div>
        </section>

        <section className={`mb-4 rounded-2xl border p-3 ${c.panelAlt}`}>
          <div className="mb-3 text-xs font-semibold">打印预览</div>
          <div className="flex flex-wrap gap-3">
            <PreviewCheckbox label="打印平台" checked={ctx.showBed} onClick={ctx.toggleBed} />
            <PreviewCheckbox
              label="喷嘴"
              checked={showNozzle}
              onClick={() => setShowNozzle(!showNozzle)}
            />
          </div>

          <div className="mt-4 space-y-3 border-t pt-3">
            <ToggleRow label="走线" checked={showToolpath} onChange={() => setShowToolpath(!showToolpath)} />
            <ToggleRow label="空驶移动" checked={travelVisible} onChange={toggleTravel} />
          </div>
        </section>

        <section className={`rounded-2xl border p-3 ${c.panelAlt}`}>
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold">
            <Palette className="h-4 w-4 text-[#10b981]" />
            色彩方案
          </div>
          <select
            value={colorMode}
            onChange={() => setColorMode("toolpath")}
            className={`mb-3 h-10 w-full rounded-md border px-3 text-sm shadow-none outline-none ${c.input}`}
          >
            <option value="toolpath">走线类型</option>
          </select>

          <div className="space-y-2">
            {typeRows.map((row) => (
              <button
                key={row.type}
                onClick={() => ctx.toggleGcodeType(row.type)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-[11px] ${c.input}`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: row.color, opacity: row.visible ? 1 : 0.3 }} />
                  <span className={`truncate ${row.visible ? "" : "opacity-45"}`}>{row.label}</span>
                </span>
                <Route className={`h-3.5 w-3.5 ${row.visible ? "text-[#10b981]" : c.muted}`} />
              </button>
            ))}
          </div>
        </section>
      </div>
    </aside>
  );
}

function PreviewCheckbox({
  label,
  checked,
  onClick,
}: {
  label: string;
  checked: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2 text-[12px] font-medium transition-opacity hover:opacity-90"
    >
      <span
        className={`flex h-8 w-8 items-center justify-center rounded-[6px] border ${
          checked
            ? "border-[#10b981] bg-[#10b981] text-white"
            : "border-gray-300 bg-white text-transparent dark:border-white/15 dark:bg-white/5"
        }`}
      >
        <Check className="h-4 w-4" />
      </span>
      <span>{label}</span>
    </button>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-[11px]">
      <span className="font-medium">{label}</span>
      <button
        type="button"
        onClick={onChange}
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
