"use client";

import { ShieldCheck } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { SUPPORT_TYPES } from "@/lib/types";
import {
  Card,
  NumberRow,
  SelectRow,
  TextRow,
  ToggleRow,
  type SidebarPanelBaseProps,
} from "@/components/studio-right-sidebar/shared";

export default function StudioRightSidebarSupportPanel({
  c,
}: SidebarPanelBaseProps) {
  const ctx = useApp();

  return (
    <div className="space-y-5">
      <Card title="支撑" icon={<ShieldCheck className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
        <ToggleRow label="自动支撑" checked={ctx.support.enabled} onChange={(checked) => ctx.setSupport({ enabled: checked })} />
        <SelectRow label="类型" value={ctx.support.type} options={SUPPORT_TYPES} onChange={(v) => ctx.setSupport({ type: v })} inputClass={c.input} disabled={!ctx.support.enabled} />
        <NumberRow label="阈值角度" value={ctx.support.thresholdAngle} unit="°" onChange={(v) => ctx.setSupport({ thresholdAngle: Math.max(0, Math.min(90, v)) })} inputClass={c.input} muted={c.muted} disabled={!ctx.support.enabled} />
        <TextRow label="阈值支撑比例" value={ctx.support.thresholdOverlap} onChange={(v) => ctx.setSupport({ thresholdOverlap: v })} inputClass={c.input} muted={c.muted} suffix="mm 或 %" disabled={!ctx.support.enabled} />
        <ToggleRow label="仅在打印板生成" checked={ctx.support.onBuildPlateOnly} onChange={(checked) => ctx.setSupport({ onBuildPlateOnly: checked })} disabled={!ctx.support.enabled} />
      </Card>
    </div>
  );
}
