"use client";

import { Package2, Sliders } from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TABS, type SidebarThemeClasses, type TabId } from "@/components/studio-right-sidebar/shared";

type StudioRightSidebarHeaderProps = {
  c: SidebarThemeClasses;
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  nozzleOptions: { name: string; nozzle: string }[];
};

export default function StudioRightSidebarHeader({
  c,
  activeTab,
  setActiveTab,
  nozzleOptions,
}: StudioRightSidebarHeaderProps) {
  const ctx = useApp();

  return (
    <div className={`border-b px-4 py-3 ${ctx.theme === "dark" ? "border-white/10" : "border-[#e5e7eb]"}`}>
      <div className="mb-3">
        <div className="mb-1.5 flex items-center gap-1.5">
          <Package2 className="h-3.5 w-3.5 text-[#10b981]" />
          <span className="text-xs font-semibold">喷嘴</span>
          <span className={`truncate text-[11px] ${c.muted}`}>
            {ctx.selectedMachine?.printer_model || "未选择打印机"}
          </span>
        </div>
        <Select
          value={ctx.sliceParams.machine || "__empty__"}
          onValueChange={(value) =>
            ctx.setSliceParam("machine", value === "__empty__" ? "" : value)
          }
          disabled={!ctx.selectedMachine}
        >
          <SelectTrigger
            className={`h-10 rounded-lg border px-3 text-left text-[13px] font-medium shadow-none ${c.input} ${
              ctx.theme === "dark" ? "data-[placeholder]:text-slate-400" : "data-[placeholder]:text-gray-400"
            }`}
          >
            <SelectValue placeholder={ctx.selectedMachine ? "-- 选择喷嘴 --" : "请先选择打印机"} />
          </SelectTrigger>
          <SelectContent className="max-h-[360px]">
            <SelectItem value="__empty__">
              {ctx.selectedMachine ? "-- 选择喷嘴 --" : "请先选择打印机"}
            </SelectItem>
            {nozzleOptions.map((variant) => (
              <SelectItem key={variant.name} value={variant.name}>
                {variant.nozzle}mm 喷嘴
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="mb-2 flex items-center gap-1.5">
        <Sliders className="h-3.5 w-3.5 text-[#10b981]" />
        <span className="text-xs font-semibold">切片参数</span>
      </div>

      <Select
        value={ctx.sliceParams.process || "__empty__"}
        onValueChange={(value) =>
          ctx.setSliceParam("process", value === "__empty__" ? "" : value)
        }
        disabled={!ctx.sliceParams.machine}
      >
        <SelectTrigger
          className={`h-10 rounded-lg border px-3 text-left text-[13px] font-medium shadow-none ${c.input} ${
            ctx.theme === "dark" ? "data-[placeholder]:text-slate-400" : "data-[placeholder]:text-gray-400"
          }`}
        >
          <SelectValue placeholder={ctx.sliceParams.machine ? "-- 选择工艺 --" : "请先选择机型"} />
        </SelectTrigger>
        <SelectContent className="max-h-[360px]">
          <SelectItem value="__empty__">
            {ctx.sliceParams.machine ? "-- 选择工艺 --" : "请先选择机型"}
          </SelectItem>
          {ctx.compatibleProcesses.map((process) => (
            <SelectItem key={process} value={process}>
              {process}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className={`mt-2.5 flex items-center gap-0.5 rounded-lg border p-0.5 ${c.section}`}>
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-1 items-center justify-center gap-1 rounded py-1 text-[10px] font-medium transition-colors ${
                active ? c.activeTab : c.idleTab
              }`}
              title={tab.label}
            >
              <Icon className="h-3 w-3" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
