"use client";

import { ColorSchemeCard } from "./preview-inspector/ColorSchemeCard";
import { LayerHeightCard } from "./preview-inspector/LayerHeightCard";
import { PositionInfoCard } from "./preview-inspector/PositionInfoCard";
import { PreviewOffsetCard } from "./preview-inspector/PreviewOffsetCard";
import { ViewOptionsCard } from "./preview-inspector/ViewOptionsCard";

type StudioShellPreviewInspectorProps = {
  currentLayerIndex: number;
  currentLayerZ: number;
  totalLayers: number;
  currentPosition: [number, number, number];
  currentSpeed: number;
  showToolpath: boolean;
  setShowToolpath: (value: boolean) => void;
  showNozzle: boolean;
  setShowNozzle: (value: boolean) => void;
  travelVisible: boolean;
  toggleTravel: () => void;
  colorMode: import("@/lib/gcode-color-modes").PreviewColorMode;
  setColorMode: (value: import("@/lib/gcode-color-modes").PreviewColorMode) => void;
  colorSchemeRows: {
    key: string;
    label: string;
    color: string;
    visible: boolean;
    interactive: boolean;
    type?: string;
  }[];
  setLayerIndex: (index: number) => void;
  previewOffsetX: string;
  previewOffsetZ: string;
  setPreviewOffsetX: (value: string) => void;
  setPreviewOffsetZ: (value: string) => void;
  resetPreviewOffset: () => void;
};

export default function StudioShellPreviewInspector({
  currentLayerIndex,
  currentLayerZ,
  totalLayers,
  currentPosition,
  currentSpeed,
  showToolpath,
  setShowToolpath,
  showNozzle,
  setShowNozzle,
  travelVisible,
  toggleTravel,
  colorMode,
  setColorMode,
  colorSchemeRows,
  setLayerIndex,
  previewOffsetX,
  previewOffsetZ,
  setPreviewOffsetX,
  setPreviewOffsetZ,
  resetPreviewOffset,
}: StudioShellPreviewInspectorProps) {
  return (
    <>
      <div className="pointer-events-none absolute right-4 top-[20px] z-[20] flex items-start gap-3">
        <LayerHeightCard
          currentLayerIndex={currentLayerIndex}
          currentLayerZ={currentLayerZ}
          totalLayers={totalLayers}
          setLayerIndex={setLayerIndex}
        />

        <div className="flex flex-col gap-3">
          <ViewOptionsCard
            showNozzle={showNozzle}
            setShowNozzle={setShowNozzle}
            showToolpath={showToolpath}
            setShowToolpath={setShowToolpath}
            travelVisible={travelVisible}
            toggleTravel={toggleTravel}
          />
          <ColorSchemeCard
            colorMode={colorMode}
            setColorMode={setColorMode}
            rows={colorSchemeRows}
          />
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-[108px] left-1/2 z-[24] -translate-x-1/2">
        <PositionInfoCard
          currentPosition={currentPosition}
          currentSpeed={currentSpeed}
        />
      </div>

      <div className="pointer-events-none absolute bottom-[108px] right-4 z-[24]">
        <PreviewOffsetCard
          offsetX={previewOffsetX}
          offsetZ={previewOffsetZ}
          setOffsetX={setPreviewOffsetX}
          setOffsetZ={setPreviewOffsetZ}
          onReset={resetPreviewOffset}
        />
      </div>
    </>
  );
}
