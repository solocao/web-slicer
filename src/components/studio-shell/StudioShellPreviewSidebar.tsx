"use client";

import {
  type BuildPlateType,
  type PlateObjectSummary,
  type StudioThemeClasses,
} from "@/components/studio-shell/shared";
import { GCodePreviewPanel } from "./preview-sidebar/GCodePreviewPanel";
import { ModelListPanel } from "./preview-sidebar/ModelListPanel";
import { PrinterInfoPanel } from "./preview-sidebar/PrinterInfoPanel";

type StudioShellPreviewSidebarProps = {
  t: StudioThemeClasses;
  theme: "dark" | "light";
  selectedMachineModel: string;
  buildPlateType: BuildPlateType;
  currentPlateLabel: string;
  currentObjects: PlateObjectSummary[];
  modelSizeText: string | null;
  totalTime: number;
  totalMass: number;
  filamentLengthM: number;
  filamentCost: number;
  typeRows: {
    type: string;
    label: string;
    color: string;
    time: number;
    percentage: number;
    length: number;
    mass: number;
    visible: boolean;
  }[];
};

export default function StudioShellPreviewSidebar({
  t,
  theme,
  selectedMachineModel,
  buildPlateType,
  currentPlateLabel,
  currentObjects,
  modelSizeText,
  totalTime,
  totalMass,
  filamentLengthM,
  filamentCost,
  typeRows,
}: StudioShellPreviewSidebarProps) {
  return (
    <div className="pointer-events-none absolute left-3 top-5 z-[20] flex max-h-[calc(100%-1.5rem)] flex-col gap-5 overflow-y-auto pr-1">
      <div className="flex w-[272px] flex-col gap-4">
        <PrinterInfoPanel
          t={t}
          selectedMachineModel={selectedMachineModel}
          buildPlateType={buildPlateType}
        />
        <ModelListPanel
          t={t}
          currentPlateLabel={currentPlateLabel}
          currentObjects={currentObjects}
          modelSizeText={modelSizeText}
        />
      </div>

      <GCodePreviewPanel
        t={t}
        theme={theme}
        totalTime={totalTime}
        totalMass={totalMass}
        filamentLengthM={filamentLengthM}
        filamentCost={filamentCost}
        typeRows={typeRows}
        className="w-[356px]"
      />
    </div>
  );
}
