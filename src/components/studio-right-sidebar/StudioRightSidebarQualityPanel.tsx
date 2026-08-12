"use client";

import { Gauge, Grid3X3, Layers3 } from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  Card,
  NumberRow,
  type SidebarPanelBaseProps,
} from "@/components/studio-right-sidebar/shared";

export default function StudioRightSidebarQualityPanel({
  c,
}: SidebarPanelBaseProps) {
  const ctx = useApp();

  return (
    <div className="space-y-5">
      <Card title="层高" icon={<Layers3 className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
        <NumberRow label="层高" value={ctx.quality.layerHeight} unit="mm" onChange={(v) => ctx.setQuality({ layerHeight: v })} inputClass={c.input} muted={c.muted} step={0.01} />
        <NumberRow label="首层层高" value={ctx.quality.initialLayerHeight} unit="mm" onChange={(v) => ctx.setQuality({ initialLayerHeight: v })} inputClass={c.input} muted={c.muted} step={0.01} />
      </Card>

      <Card title="线宽" icon={<Grid3X3 className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
        <NumberRow label="默认线宽" value={ctx.quality.lineWidth} unit="mm" onChange={(v) => ctx.setQuality({ lineWidth: v })} inputClass={c.input} muted={c.muted} step={0.01} />
        <NumberRow label="外墙线宽" value={ctx.quality.outerWallLineWidth} unit="mm" onChange={(v) => ctx.setQuality({ outerWallLineWidth: v })} inputClass={c.input} muted={c.muted} step={0.01} />
        <NumberRow label="内墙线宽" value={ctx.quality.innerWallLineWidth} unit="mm" onChange={(v) => ctx.setQuality({ innerWallLineWidth: v })} inputClass={c.input} muted={c.muted} step={0.01} />
        <NumberRow label="顶面线宽" value={ctx.quality.topSurfaceLineWidth} unit="mm" onChange={(v) => ctx.setQuality({ topSurfaceLineWidth: v })} inputClass={c.input} muted={c.muted} step={0.01} />
        <NumberRow label="填充线宽" value={ctx.quality.infillLineWidth} unit="mm" onChange={(v) => ctx.setQuality({ infillLineWidth: v })} inputClass={c.input} muted={c.muted} step={0.01} />
      </Card>

      <Card title="速度与温度" icon={<Gauge className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
        <NumberRow label="打印速度" value={ctx.quality.printSpeed} unit="mm/s" onChange={(v) => ctx.setQuality({ printSpeed: v })} inputClass={c.input} muted={c.muted} />
        <NumberRow label="外墙速度" value={ctx.quality.outerWallSpeed} unit="mm/s" onChange={(v) => ctx.setQuality({ outerWallSpeed: v })} inputClass={c.input} muted={c.muted} />
        <NumberRow label="内墙速度" value={ctx.quality.innerWallSpeed} unit="mm/s" onChange={(v) => ctx.setQuality({ innerWallSpeed: v })} inputClass={c.input} muted={c.muted} />
        <NumberRow label="顶面速度" value={ctx.quality.topSurfaceSpeed} unit="mm/s" onChange={(v) => ctx.setQuality({ topSurfaceSpeed: v })} inputClass={c.input} muted={c.muted} />
        <NumberRow label="填充速度" value={ctx.quality.infillSpeed} unit="mm/s" onChange={(v) => ctx.setQuality({ infillSpeed: v })} inputClass={c.input} muted={c.muted} />
        <NumberRow label="空驶速度" value={ctx.quality.travelSpeed} unit="mm/s" onChange={(v) => ctx.setQuality({ travelSpeed: v })} inputClass={c.input} muted={c.muted} />
        <NumberRow label="热床温度" value={ctx.quality.bedTemperature} unit="°C" onChange={(v) => ctx.setQuality({ bedTemperature: v })} inputClass={c.input} muted={c.muted} />
        <NumberRow label="喷嘴温度" value={ctx.quality.nozzleTemperature} unit="°C" onChange={(v) => ctx.setQuality({ nozzleTemperature: v })} inputClass={c.input} muted={c.muted} />
      </Card>
    </div>
  );
}
