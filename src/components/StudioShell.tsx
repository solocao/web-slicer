"use client";

import { useRef, useState } from "react";
import GCodeOverlay from "@/components/GCodeOverlay";
import StudioRightSidebar from "@/components/StudioRightSidebar";
import Viewer3D from "@/components/Viewer3D";
import StudioShellLeftSidebar from "@/components/studio-shell/StudioShellLeftSidebar";
import StudioShellPreviewInspector from "@/components/studio-shell/StudioShellPreviewInspector";
import StudioShellPreviewPlaybackBar from "@/components/studio-shell/StudioShellPreviewPlaybackBar";
import StudioShellPreviewSidebar from "@/components/studio-shell/StudioShellPreviewSidebar";
import StudioShellTopBars from "@/components/studio-shell/StudioShellTopBars";
import StudioShellViewerOverlay from "@/components/studio-shell/StudioShellViewerOverlay";
import { type BuildPlateType } from "@/components/studio-shell/shared";
import { useStudioPreviewState } from "@/components/studio-shell/useStudioPreviewState";
import { useStudioShellState } from "@/components/studio-shell/useStudioShellState";

export default function StudioShell() {
  const {
    ctx,
    t,
    plateThumbs,
    currentPlateIndex,
    isCurrentPlateEmpty,
    currentObjects,
    machineGroups,
    selectedMachineModel,
    handleMachineModelChange,
    plateTransformSummary,
    canPreview,
    fileSize,
    modelSizeText,
    sliceDisabled,
    currentPlateLabel,
  } = useStudioShellState();
  const previewState = useStudioPreviewState();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [buildPlateType, setBuildPlateType] = useState<BuildPlateType>("pei-textured");
  const [activeCenterTool, setActiveCenterTool] = useState<
    "move" | "rotate" | "scale" | "mirror" | "arrange" | "reset" | "array" | "measure"
  >("move");

  const handleFile = async (file: File) => {
    try {
      await ctx.loadFile(file);
    } catch (err) {
      console.error("加载模型失败:", err);
      alert(err instanceof Error ? err.message : "加载模型失败");
    }
  };

  return (
    <div className={`flex h-full min-h-0 flex-col ${t.app}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".3mf,.stl,.obj,.step,.stp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
          e.target.value = "";
        }}
      />

      <StudioShellTopBars
        t={t}
        theme={ctx.theme}
        viewMode={ctx.viewMode}
        canPreview={canPreview}
        currentFileName={ctx.currentFile?.name || null}
        currentPlateLabel={currentPlateLabel}
        currentObjects={currentObjects}
        slicePercent={ctx.slicePercent}
        sliceEnabled={ctx.sliceEnabled}
        currentFileLoaded={!!ctx.currentFile}
        hasMachine={!!ctx.sliceParams.machine}
        hasProcess={!!ctx.sliceParams.process}
        hasFilament={!!ctx.sliceParams.filament}
        onSwitchViewMode={ctx.setViewMode}
        onOpenFile={() => fileInputRef.current?.click()}
        onToggleTheme={() => ctx.setTheme(ctx.theme === "dark" ? "light" : "dark")}
        onSlice={() => void ctx.doSlice()}
      />

      <div className="flex min-h-0 flex-1">
        {ctx.viewMode !== "gcode" && (
          <StudioShellLeftSidebar
            t={t}
            theme={ctx.theme}
            plates={ctx.plates}
            plateLayouts={ctx.plateLayouts}
            plateThumbs={plateThumbs}
            filamentColors={ctx.filamentColors}
            sliceParams={{ filament: ctx.sliceParams.filament }}
            selectedMachineModel={selectedMachineModel}
            machineGroups={machineGroups}
            buildPlateType={buildPlateType}
            currentPlate={ctx.currentPlate}
            currentPlateIndex={currentPlateIndex}
            currentObjects={currentObjects}
            isCurrentPlateEmpty={isCurrentPlateEmpty}
            modelSizeText={modelSizeText}
            bedWidth={ctx.bedWidth}
            bedDepth={ctx.bedDepth}
            printableHeight={ctx.printableHeight}
            handleMachineModelChange={handleMachineModelChange}
            setBuildPlateType={setBuildPlateType}
            onSwitchPlate={ctx.switchPlate}
            onCreatePlate={ctx.createPlate}
            onDeletePlate={ctx.deletePlate}
            onMoveObject={(objId, targetIdx) => {
              if (currentPlateIndex != null) {
                ctx.moveObject(currentPlateIndex, objId, targetIdx);
              }
            }}
            onAutoArrange={() => currentPlateIndex != null && ctx.autoArrange(currentPlateIndex)}
            onAddArray={() => currentPlateIndex != null && ctx.addArray(currentPlateIndex, 2, 1, 10, 0)}
            onMirrorPlate={() => currentPlateIndex != null && ctx.mirrorPlate(currentPlateIndex)}
            onResetPlate={() => currentPlateIndex != null && ctx.resetPlate(currentPlateIndex)}
            plateTransformSummary={plateTransformSummary}
          />
        )}

        <main className="relative min-w-0 flex-1">
          <div className={`relative h-full w-full ${t.viewerWrap}`}>
            <Viewer3D />
            {ctx.viewMode === "gcode" && ctx.gcodePreview && (
              <GCodeOverlay
                preview={ctx.gcodePreview}
                currentStep={previewState.currentStep}
                showToolpath={previewState.showToolpath}
                showNozzle={previewState.showNozzle}
                colorMode={previewState.colorMode}
              />
            )}

            <StudioShellViewerOverlay
              t={t}
              theme={ctx.theme}
              viewMode={ctx.viewMode}
              gcodePreview={ctx.gcodePreview}
              slicePercent={ctx.slicePercent}
              sliceProgress={ctx.sliceProgress}
              fileSize={fileSize}
              canUndo={ctx.canUndo}
              canRedo={ctx.canRedo}
              activeCenterTool={activeCenterTool}
              currentPlateIndex={currentPlateIndex}
              isCurrentPlateEmpty={isCurrentPlateEmpty}
              setActiveCenterTool={setActiveCenterTool}
              onMirrorPlate={() => currentPlateIndex != null && ctx.mirrorPlate(currentPlateIndex)}
              onAutoArrange={() => currentPlateIndex != null && ctx.autoArrange(currentPlateIndex)}
              onResetPlate={() => currentPlateIndex != null && ctx.resetPlate(currentPlateIndex)}
              onAddArray={() => currentPlateIndex != null && ctx.addArray(currentPlateIndex, 2, 1, 10, 0)}
              onUndo={ctx.undo}
              onRedo={ctx.redo}
              onSlice={() => void ctx.doSlice()}
              onDownloadGcode={ctx.downloadGcode}
              onDownloadProject3mf={ctx.downloadProject3mf}
              project3mfUrl={ctx.project3mfUrl}
              sliceDisabled={sliceDisabled}
              currentLayerIndex={previewState.currentLayerIndex}
            />

            {ctx.viewMode === "gcode" && ctx.gcodePreview && (
              <StudioShellPreviewSidebar
                t={t}
                theme={ctx.theme}
                selectedMachineModel={selectedMachineModel}
                buildPlateType={buildPlateType}
                currentPlateLabel={currentPlateLabel}
                currentObjects={currentObjects}
                modelSizeText={modelSizeText}
                totalTime={ctx.gcodePreview.totalTime}
                totalMass={ctx.gcodePreview.totalMass}
                filamentLengthM={previewState.filamentLengthM}
                filamentCost={previewState.filamentCost}
                typeRows={previewState.typeRows}
              />
            )}

            {ctx.viewMode === "gcode" && ctx.gcodePreview && (
              <StudioShellPreviewPlaybackBar
                t={t}
                theme={ctx.theme}
                currentStep={previewState.currentStep}
                totalSteps={previewState.totalSteps}
                playing={previewState.playing}
                togglePlayback={previewState.togglePlayback}
                resetPlayback={previewState.resetPlayback}
                stepBy={previewState.stepBy}
                seekStep={previewState.seekStep}
                playbackSpeed={previewState.playbackSpeed}
                playbackSpeeds={previewState.playbackSpeeds}
                setPlaybackSpeed={previewState.setPlaybackSpeed}
                elapsedTime={previewState.currentPath?.cumulativeTime || 0}
              />
            )}

            {/* 浮窗操作区：作为 Canvas 上的覆盖层，定位在 Canvas 右上角 */}
            {ctx.viewMode === "gcode" && ctx.gcodePreview && (
              <StudioShellPreviewInspector
                currentLayerIndex={previewState.currentLayerIndex}
                currentLayerZ={previewState.currentLayerZ}
                totalLayers={ctx.gcodePreview.totalLayers}
                currentPosition={previewState.currentPosition}
                currentSpeed={previewState.currentSpeed}
                showToolpath={previewState.showToolpath}
                setShowToolpath={previewState.setShowToolpath}
                showNozzle={previewState.showNozzle}
                setShowNozzle={previewState.setShowNozzle}
                travelVisible={previewState.travelVisible}
                toggleTravel={previewState.toggleTravel}
                colorMode={previewState.colorMode}
                setColorMode={previewState.setColorMode}
                colorSchemeRows={previewState.colorSchemeRows.map(({ key, label, color, visible, interactive, type }) => ({
                  key,
                  label,
                  color,
                  visible,
                  interactive,
                  type,
                }))}
                setLayerIndex={previewState.setLayerIndex}
              />
            )}
          </div>
        </main>

        {ctx.viewMode !== "gcode" && <StudioRightSidebar />}
      </div>
    </div>
  );
}
