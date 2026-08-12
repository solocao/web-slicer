"use client";

import { Package2 } from "lucide-react";
import { type BuildPlateType, PLATE_TYPES, type StudioThemeClasses } from "@/components/studio-shell/shared";
import { PREVIEW_FLOAT_PANEL } from "./shared";

type PrinterInfoPanelProps = {
  t: StudioThemeClasses;
  selectedMachineModel: string;
  buildPlateType: BuildPlateType;
};

export function PrinterInfoPanel({
  t,
  selectedMachineModel,
  buildPlateType,
}: PrinterInfoPanelProps) {
  const plateType = PLATE_TYPES.find((item) => item.value === buildPlateType) || PLATE_TYPES[0];

  return (
    <section className={`${PREVIEW_FLOAT_PANEL} w-[272px]`}>
      <div className="mb-2 flex items-center gap-2">
        <Package2 className="h-4 w-4 text-[#10b981]" />
        <div className="text-[12px] font-semibold">打印机</div>
      </div>
      <div className="truncate text-[13px] font-medium">{selectedMachineModel || "未选择打印机"}</div>
      <div className={`mt-1 text-[10px] ${t.muted}`}>{plateType.label} / 0.4 喷嘴</div>
    </section>
  );
}
