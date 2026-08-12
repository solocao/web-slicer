"use client";

import { Grid3X3, Layers3, Settings2, ShieldCheck, Sliders, Thermometer } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type TabId = "process" | "quality" | "strength" | "support" | "preview" | "tools";

export type NozzleOption = { name: string; nozzle: string };

export type SidebarPanelBaseProps = {
  c: SidebarThemeClasses;
};

export type SidebarPreviewPanelProps = SidebarPanelBaseProps & {
  sortedTypes: string[];
};

export type SidebarToolsPanelProps = SidebarPanelBaseProps & {
  nozzleOptions: NozzleOption[];
  presetNames: string[];
  modelDimensions: string | null;
  presetName: string;
  setPresetName: (name: string) => void;
  selectedPreset: string;
  setSelectedPreset: (name: string) => void;
  importPresetInputRef: React.RefObject<HTMLInputElement | null>;
};

export const TABS: {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "process", label: "工艺", icon: Sliders },
  { id: "quality", label: "质量", icon: Settings2 },
  { id: "strength", label: "强度", icon: Grid3X3 },
  { id: "support", label: "支撑", icon: ShieldCheck },
  { id: "preview", label: "预览", icon: Layers3 },
  { id: "tools", label: "其他", icon: Thermometer },
];

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0s";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function formatModelDimensions(
  modelInfo: { sizeX: number; sizeY: number; sizeZ: number } | null
): string | null {
  if (
    !modelInfo ||
    !Number.isFinite(modelInfo.sizeX) ||
    !Number.isFinite(modelInfo.sizeY) ||
    !Number.isFinite(modelInfo.sizeZ)
  ) {
    return null;
  }
  return `${modelInfo.sizeX.toFixed(1)} × ${modelInfo.sizeY.toFixed(1)} × ${modelInfo.sizeZ.toFixed(1)} mm`;
}

export function shellClasses(theme: "dark" | "light") {
  return theme === "dark"
    ? {
        panel: "bg-[#16181d] border-white/10 text-slate-200",
        section: "bg-white/5 border-white/10",
        input: "bg-white/5 border-white/10 text-slate-100",
        muted: "text-slate-400",
        subtle: "text-slate-500",
        hover: "hover:bg-white/5",
        activeTab: "bg-white/15 text-white shadow-xs",
        idleTab: "text-slate-400 hover:text-slate-200",
      }
    : {
        panel: "bg-white border-[#e5e7eb] text-[#1f2937]",
        section: "bg-[#f8fafc] border-[#e5e7eb]",
        input: "bg-white border-[#e5e7eb] text-[#1f2937]",
        muted: "text-gray-500",
        subtle: "text-gray-400",
        hover: "hover:bg-gray-100",
        activeTab: "bg-white text-[#10b981] shadow-xs font-semibold",
        idleTab: "text-gray-500 hover:text-gray-700",
      };
}

export type SidebarThemeClasses = ReturnType<typeof shellClasses>;

export function ProcessSection({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-1.5 flex items-center gap-2 text-[12px] font-semibold">
        {icon}
        <span>{title}</span>
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

export function NumberField({
  label,
  value,
  unit,
  onChange,
  inputClass,
  muted,
  step = 1,
}: {
  label: string;
  value: number;
  unit: string;
  onChange: (value: number) => void;
  inputClass: string;
  muted: string;
  step?: number;
}) {
  return (
    <div className="flex items-center gap-3">
      <label className="min-w-0 flex-1 text-[11px] font-medium leading-4">{label}</label>
      <div className="flex w-[132px] shrink-0 items-center gap-1.5">
        <input
          type="number"
          value={value}
          step={step}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          className={`h-8 w-full rounded-md border px-2.5 text-[12px] outline-none ${inputClass}`}
        />
        <span className={`min-w-[24px] text-[10px] ${muted}`}>{unit}</span>
      </div>
    </div>
  );
}

export function Card({
  title,
  icon,
  children,
  theme,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  theme: "dark" | "light";
}) {
  const sectionClass =
    theme === "dark"
      ? "bg-white/5 border-white/10"
      : "bg-[#f8fafc] border-[#e5e7eb]";

  return (
    <div>
      <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold">
        {icon}
        {title}
      </h3>
      <div className={`rounded-xl border p-3 ${sectionClass}`}>{children}</div>
    </div>
  );
}

export function InfoLine({
  label,
  value,
  muted,
}: {
  label: string;
  value: string;
  muted: string;
}) {
  return (
    <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
      <span className={muted}>{label}</span>
      <span className="truncate font-medium">{value}</span>
    </div>
  );
}

export function InfoTile({
  label,
  value,
  muted,
}: {
  label: string;
  value: string;
  muted: string;
}) {
  return (
    <div className="rounded-md bg-black/5 px-2 py-2 dark:bg-white/5">
      <div className={`mb-0.5 text-[10px] ${muted}`}>{label}</div>
      <div className="text-[11px] font-medium">{value}</div>
    </div>
  );
}

export function NumberRow({
  label,
  value,
  unit,
  onChange,
  inputClass,
  muted,
  step = 1,
  disabled = false,
}: {
  label: string;
  value: number;
  unit: string;
  onChange: (value: number) => void;
  inputClass: string;
  muted: string;
  step?: number;
  disabled?: boolean;
}) {
  return (
    <div className={`mb-2 flex items-center gap-3 ${disabled ? "opacity-40" : ""}`}>
      <label className="min-w-0 flex-1 text-[11px] font-medium leading-4">{label}</label>
      <div className="flex w-[132px] shrink-0 items-center gap-1.5">
        <input
          type="number"
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          disabled={disabled}
          className={`h-8 w-full rounded-md border px-2.5 text-[12px] outline-none ${inputClass}`}
        />
        <span className={`min-w-[24px] text-[10px] ${muted}`}>{unit}</span>
      </div>
    </div>
  );
}

export function TextRow({
  label,
  value,
  onChange,
  inputClass,
  muted,
  suffix,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  inputClass: string;
  muted: string;
  suffix: string;
  disabled?: boolean;
}) {
  return (
    <div className={`mb-2 flex items-center gap-3 ${disabled ? "opacity-40" : ""}`}>
      <label className="min-w-0 flex-1 text-[11px] font-medium leading-4">{label}</label>
      <div className="flex w-[132px] shrink-0 items-center gap-1.5">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className={`h-8 w-full rounded-md border px-2.5 text-[12px] outline-none ${inputClass}`}
        />
        <span className={`min-w-[38px] text-[10px] ${muted}`}>{suffix}</span>
      </div>
    </div>
  );
}

export function SelectRow({
  label,
  value,
  options,
  onChange,
  inputClass,
  disabled = false,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  inputClass: string;
  disabled?: boolean;
}) {
  return (
    <div className={`mb-2 flex items-center gap-3 ${disabled ? "opacity-40" : ""}`}>
      <label className="min-w-0 flex-1 text-[11px] font-medium leading-4">{label}</label>
      <div className="w-[132px] shrink-0">
        <Select value={value} onValueChange={onChange} disabled={disabled}>
          <SelectTrigger className={`h-8 rounded-md px-2.5 text-[12px] shadow-none ${inputClass}`}>
            <SelectValue placeholder="请选择" />
          </SelectTrigger>
          <SelectContent className="max-h-[320px]">
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

export function ToggleRow({
  label,
  checked,
  onChange,
  disabled = false,
  compact = false,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={`${compact ? "" : "mb-2.5"} flex items-center justify-between gap-2 ${disabled ? "opacity-40" : ""}`}>
      <span className={`${compact ? "text-xs" : "text-[11px]"} font-medium`}>{label}</span>
      <button
        type="button"
        onClick={() => !disabled && onChange(!checked)}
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

export function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
  muted,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  muted: string;
}) {
  return (
    <div className="mb-2.5">
      <div className="mb-1 flex items-center justify-between text-[11px]">
        <span>{label}</span>
        <span className={muted}>{value.toFixed(2)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-[#10b981]"
      />
    </div>
  );
}

export function ActionButton({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="rounded-md border border-[var(--border)] bg-[var(--btn-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--btn-text)] disabled:opacity-40"
    >
      {label}
    </button>
  );
}
