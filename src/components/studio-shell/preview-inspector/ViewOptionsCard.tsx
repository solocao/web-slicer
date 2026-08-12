"use client";

import { Check } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { CARD_BASE, TITLE_CLS } from "./shared";

type ViewOptionsCardProps = {
  showNozzle: boolean;
  setShowNozzle: (value: boolean) => void;
  showToolpath: boolean;
  setShowToolpath: (value: boolean) => void;
  travelVisible: boolean;
  toggleTravel: () => void;
};

export function ViewOptionsCard({
  showNozzle,
  setShowNozzle,
  showToolpath,
  setShowToolpath,
  travelVisible,
  toggleTravel,
}: ViewOptionsCardProps) {
  const ctx = useApp();

  return (
    <section className={`${CARD_BASE} w-[192px]`}>
      <div className={TITLE_CLS}>视图选项</div>
      <div className="space-y-3">
        <PreviewCheckbox label="打印平台" checked={ctx.showBed} onClick={ctx.toggleBed} />
        <PreviewCheckbox label="喷嘴" checked={showNozzle} onClick={() => setShowNozzle(!showNozzle)} />
        <PreviewCheckbox
          label="走线"
          checked={showToolpath}
          onClick={() => setShowToolpath(!showToolpath)}
        />
        <PreviewCheckbox label="空驶移动" checked={travelVisible} onClick={toggleTravel} />
        <PreviewCheckbox label="打印头" checked={false} onClick={() => {}} disabled />
        <PreviewCheckbox label="Z 跳跃" checked={false} onClick={() => {}} disabled />
      </div>
    </section>
  );
}

function PreviewCheckbox({
  label,
  checked,
  onClick,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center gap-3 text-[12px] font-medium transition-opacity ${
        disabled ? "cursor-not-allowed text-slate-300" : "text-slate-700 hover:opacity-80"
      }`}
    >
      <span
        className={`flex h-[18px] w-[18px] items-center justify-center rounded-[4px] border transition-colors ${
          checked
            ? "border-emerald-500 bg-emerald-500 text-white"
            : "border-slate-300 bg-white text-transparent"
        }`}
      >
        <Check className="h-3 w-3" strokeWidth={3} />
      </span>
      <span>{label}</span>
    </button>
  );
}
