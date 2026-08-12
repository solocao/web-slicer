"use client";

import StudioRightSidebarPreviewPanel from "@/components/studio-right-sidebar/StudioRightSidebarPreviewPanel";
import StudioRightSidebarProcessPanel from "@/components/studio-right-sidebar/StudioRightSidebarProcessPanel";
import StudioRightSidebarQualityPanel from "@/components/studio-right-sidebar/StudioRightSidebarQualityPanel";
import StudioRightSidebarStrengthPanel from "@/components/studio-right-sidebar/StudioRightSidebarStrengthPanel";
import StudioRightSidebarSupportPanel from "@/components/studio-right-sidebar/StudioRightSidebarSupportPanel";
import StudioRightSidebarToolsPanel from "@/components/studio-right-sidebar/StudioRightSidebarToolsPanel";
import {
  type SidebarPreviewPanelProps,
  type SidebarThemeClasses,
  type SidebarToolsPanelProps,
  type TabId,
} from "@/components/studio-right-sidebar/shared";

type StudioRightSidebarPanelsProps = {
  activeTab: TabId;
  c: SidebarThemeClasses;
  sortedTypes: SidebarPreviewPanelProps["sortedTypes"];
  nozzleOptions: SidebarToolsPanelProps["nozzleOptions"];
  presetNames: SidebarToolsPanelProps["presetNames"];
  modelDimensions: SidebarToolsPanelProps["modelDimensions"];
  presetName: SidebarToolsPanelProps["presetName"];
  setPresetName: SidebarToolsPanelProps["setPresetName"];
  selectedPreset: SidebarToolsPanelProps["selectedPreset"];
  setSelectedPreset: SidebarToolsPanelProps["setSelectedPreset"];
  importPresetInputRef: SidebarToolsPanelProps["importPresetInputRef"];
};

export default function StudioRightSidebarPanels({
  activeTab,
  c,
  sortedTypes,
  nozzleOptions,
  presetNames,
  modelDimensions,
  presetName,
  setPresetName,
  selectedPreset,
  setSelectedPreset,
  importPresetInputRef,
}: StudioRightSidebarPanelsProps) {
  if (activeTab === "process") {
    return <StudioRightSidebarProcessPanel c={c} />;
  }

  if (activeTab === "quality") {
    return <StudioRightSidebarQualityPanel c={c} />;
  }

  if (activeTab === "strength") {
    return <StudioRightSidebarStrengthPanel c={c} />;
  }

  if (activeTab === "support") {
    return <StudioRightSidebarSupportPanel c={c} />;
  }

  if (activeTab === "preview") {
    return <StudioRightSidebarPreviewPanel c={c} sortedTypes={sortedTypes} />;
  }

  return (
    <StudioRightSidebarToolsPanel
      c={c}
      nozzleOptions={nozzleOptions}
      presetNames={presetNames}
      modelDimensions={modelDimensions}
      presetName={presetName}
      setPresetName={setPresetName}
      selectedPreset={selectedPreset}
      setSelectedPreset={setSelectedPreset}
      importPresetInputRef={importPresetInputRef}
    />
  );
}
