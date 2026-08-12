"use client";

import { Grid3X3, Sparkles } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { INFILL_PATTERNS, SURFACE_PATTERNS } from "@/lib/types";
import {
  Card,
  NumberRow,
  SelectRow,
  TextRow,
  type SidebarPanelBaseProps,
} from "@/components/studio-right-sidebar/shared";

export default function StudioRightSidebarStrengthPanel({
  c,
}: SidebarPanelBaseProps) {
  const ctx = useApp();

  return (
    <div className="space-y-5">
      <Card title="壁与壳体" icon={<Grid3X3 className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
        <NumberRow label="壁层数" value={ctx.strength.wallLoops} unit="层" onChange={(v) => ctx.setStrength({ wallLoops: Math.round(v) })} inputClass={c.input} muted={c.muted} />
        <NumberRow label="顶部壳体层数" value={ctx.strength.topShellLayers} unit="层" onChange={(v) => ctx.setStrength({ topShellLayers: Math.round(v) })} inputClass={c.input} muted={c.muted} />
        <NumberRow label="顶部壳体厚度" value={ctx.strength.topShellThickness} unit="mm" onChange={(v) => ctx.setStrength({ topShellThickness: v })} inputClass={c.input} muted={c.muted} step={0.1} />
        <NumberRow label="顶面密度" value={ctx.strength.topShellDensity ?? 100} unit="%" onChange={(v) => ctx.setStrength({ topShellDensity: v })} inputClass={c.input} muted={c.muted} step={5} />
        <SelectRow label="顶面图案" value={ctx.strength.topSurfacePattern} options={SURFACE_PATTERNS} onChange={(v) => ctx.setStrength({ topSurfacePattern: v })} inputClass={c.input} />
        <NumberRow label="底部壳体层数" value={ctx.strength.bottomShellLayers} unit="层" onChange={(v) => ctx.setStrength({ bottomShellLayers: Math.round(v) })} inputClass={c.input} muted={c.muted} />
        <NumberRow label="底部壳体厚度" value={ctx.strength.bottomShellThickness} unit="mm" onChange={(v) => ctx.setStrength({ bottomShellThickness: v })} inputClass={c.input} muted={c.muted} step={0.1} />
        <NumberRow label="底面密度" value={ctx.strength.bottomShellDensity ?? 100} unit="%" onChange={(v) => ctx.setStrength({ bottomShellDensity: v })} inputClass={c.input} muted={c.muted} step={5} />
        <SelectRow label="底面图案" value={ctx.strength.bottomSurfacePattern} options={SURFACE_PATTERNS} onChange={(v) => ctx.setStrength({ bottomSurfacePattern: v })} inputClass={c.input} />
      </Card>

      <Card title="填充" icon={<Sparkles className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
        <TextRow label="稀疏填充密度" value={ctx.strength.sparseInfillDensity} onChange={(v) => ctx.setStrength({ sparseInfillDensity: v })} inputClass={c.input} muted={c.muted} suffix="%" />
        <NumberRow label="填充多线" value={ctx.strength.infillEveryLayers} unit="层" onChange={(v) => ctx.setStrength({ infillEveryLayers: Math.max(1, Math.round(v)) })} inputClass={c.input} muted={c.muted} />
        <SelectRow label="稀疏填充图案" value={ctx.strength.sparseInfillPattern} options={INFILL_PATTERNS} onChange={(v) => ctx.setStrength({ sparseInfillPattern: v })} inputClass={c.input} />
        <SelectRow label="内部实心图案" value={ctx.strength.internalSolidInfillPattern} options={INFILL_PATTERNS} onChange={(v) => ctx.setStrength({ internalSolidInfillPattern: v })} inputClass={c.input} />
      </Card>
    </div>
  );
}
