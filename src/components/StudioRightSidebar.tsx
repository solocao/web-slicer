"use client";

import { useMemo, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import StudioRightSidebarFooter from "@/components/studio-right-sidebar/StudioRightSidebarFooter";
import StudioRightSidebarHeader from "@/components/studio-right-sidebar/StudioRightSidebarHeader";
import StudioRightSidebarPanels from "@/components/studio-right-sidebar/StudioRightSidebarPanels";
import {
  formatModelDimensions,
  shellClasses,
  type TabId,
} from "@/components/studio-right-sidebar/shared";

export default function StudioRightSidebar() {
  const ctx = useApp();
  const [activeTab, setActiveTab] = useState<TabId>("process");
  const [presetName, setPresetName] = useState("");
  const [selectedPreset, setSelectedPreset] = useState("");
  const importPresetInputRef = useRef<HTMLInputElement>(null);

  const c = shellClasses(ctx.theme);

  const machineGroups = useMemo(() => {
    if (!ctx.profiles) return [];
    const map = new Map<string, { name: string; nozzle: string }[]>();
    for (const m of ctx.profiles.machines) {
      const model = m.printer_model || m.name;
      const nozzle = m.nozzle_diameter?.[0] || "0.4";
      if (!map.has(model)) map.set(model, []);
      map.get(model)!.push({ name: m.name, nozzle });
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [ctx.profiles]);

  const nozzleOptions = useMemo(() => {
    const currentModel = ctx.selectedMachine?.printer_model;
    if (!currentModel) return [];
    return machineGroups.find(([model]) => model === currentModel)?.[1] || [];
  }, [ctx.selectedMachine?.printer_model, machineGroups]);

  const presetNames = Object.keys(ctx.presets);

  const sortedTypes = ctx.gcodePreview
    ? [...ctx.gcodePreview.allTypes].sort(
        (a, b) => (ctx.gcodePreview?.stats[b]?.time || 0) - (ctx.gcodePreview?.stats[a]?.time || 0)
      )
    : [];

  const modelDimensions = formatModelDimensions(ctx.modelInfo);

  return (
    <aside className={`flex h-full w-[308px] shrink-0 flex-col border-l ${c.panel}`}>
      <StudioRightSidebarHeader
        c={c}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        nozzleOptions={nozzleOptions}
      />

      <div className="flex-1 overflow-y-auto p-4">
        <StudioRightSidebarPanels
          activeTab={activeTab}
          c={c}
          nozzleOptions={nozzleOptions}
          presetNames={presetNames}
          sortedTypes={sortedTypes}
          modelDimensions={modelDimensions}
          presetName={presetName}
          setPresetName={setPresetName}
          selectedPreset={selectedPreset}
          setSelectedPreset={setSelectedPreset}
          importPresetInputRef={importPresetInputRef}
        />
      </div>

      <StudioRightSidebarFooter c={c} />
    </aside>
  );
}
