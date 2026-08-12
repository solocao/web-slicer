"use client";

import { Grid3X3, Layers3, RotateCcw, Sparkles } from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  NumberField,
  ProcessSection,
  type SidebarPanelBaseProps,
} from "@/components/studio-right-sidebar/shared";

export default function StudioRightSidebarProcessPanel({
  c,
}: SidebarPanelBaseProps) {
  const ctx = useApp();

  return (
    <div className="space-y-5">
      <ProcessSection title="层高" icon={<Layers3 className="h-3.5 w-3.5 text-[#10b981]" />}>
        <NumberField label="层高" value={ctx.quality.layerHeight} unit="mm" onChange={(v) => ctx.setQuality({ layerHeight: v })} inputClass={c.input} muted={c.muted} step={0.01} />
        <NumberField label="首层层高" value={ctx.quality.initialLayerHeight} unit="mm" onChange={(v) => ctx.setQuality({ initialLayerHeight: v })} inputClass={c.input} muted={c.muted} step={0.01} />
      </ProcessSection>

      <ProcessSection title="线宽" icon={<Sparkles className="h-3.5 w-3.5 text-[#10b981]" />}>
        <NumberField label="默认线宽" value={ctx.quality.lineWidth} unit="mm" onChange={(v) => ctx.setQuality({ lineWidth: v })} inputClass={c.input} muted={c.muted} step={0.01} />
      </ProcessSection>

      <ProcessSection title="壁" icon={<Grid3X3 className="h-3.5 w-3.5 text-[#10b981]" />}>
        <NumberField label="壁层数" value={ctx.strength.wallLoops} unit="" onChange={(v) => ctx.setStrength({ wallLoops: Math.round(v) })} inputClass={c.input} muted={c.muted} />
        <NumberField label="顶层厚度" value={ctx.strength.topShellThickness} unit="mm" onChange={(v) => ctx.setStrength({ topShellThickness: v })} inputClass={c.input} muted={c.muted} step={0.1} />
        <NumberField label="底层厚度" value={ctx.strength.bottomShellThickness} unit="mm" onChange={(v) => ctx.setStrength({ bottomShellThickness: v })} inputClass={c.input} muted={c.muted} step={0.1} />
      </ProcessSection>

      <button
        onClick={() => {
          ctx.setQuality({
            layerHeight: 0.2,
            initialLayerHeight: 0.2,
            lineWidth: 0.42,
          });
          ctx.setStrength({
            wallLoops: 2,
            topShellThickness: 1,
            bottomShellThickness: 0,
          });
        }}
        className={`flex w-full items-center justify-center gap-1 rounded-xl border px-3 py-2 text-sm font-medium ${c.input} ${c.hover}`}
      >
        <RotateCcw className="h-3.5 w-3.5" />
        恢复默认
      </button>
    </div>
  );
}
