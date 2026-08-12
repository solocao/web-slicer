"use client";

import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import {
  buildPreviewColorSchemeRows,
  type PreviewColorMode,
} from "@/lib/gcode-color-modes";
import { getTypeColor, getTypeLabel } from "@/lib/gcode-types";

const DEFAULT_FILAMENT_COST_PER_KG = 30;
const PLAYBACK_SPEEDS = [0.5, 1, 2, 5, 10] as const;

export type PreviewPlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

export type PreviewPathStep = {
  globalIndex: number;
  layerIndex: number;
  pathIndex: number;
  type: string;
  color: string;
  label: string;
  z: number;
  end: [number, number, number];
  length: number;
  extrusion: number;
  time: number;
  mass: number;
  cumulativeTime: number;
};

export function useStudioPreviewState() {
  const ctx = useApp();
  const preview = ctx.gcodePreview;
  const [currentStep, setCurrentStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<PreviewPlaybackSpeed>(1);
  const [showToolpath, setShowToolpath] = useState(true);
  const [showNozzle, setShowNozzle] = useState(true);
  const [colorMode, setColorMode] = useState<PreviewColorMode>("toolpath");

  const orderedPaths = useMemo<PreviewPathStep[]>(() => {
    if (!preview) return [];

    let cumulativeTime = 0;

    return preview.layers.flatMap((layer, layerIndex) =>
      layer.paths.map((path, pathIndex) => {
        cumulativeTime += path.time;
        return {
          globalIndex: 0,
          layerIndex,
          pathIndex,
          type: path.type,
          color: getTypeColor(path.type),
          label: getTypeLabel(path.type),
          z: layer.z,
          end: path.end,
          length: path.length,
          extrusion: path.extrusion,
          time: path.time,
          mass: path.mass,
          cumulativeTime,
        };
      })
    ).map((path, globalIndex) => ({ ...path, globalIndex }));
  }, [preview]);

  const totalSteps = orderedPaths.length;

  useEffect(() => {
    if (!preview || totalSteps === 0) {
      setCurrentStep(0);
      setPlaying(false);
      return;
    }

    setCurrentStep(totalSteps);
    setPlaying(false);
    ctx.setGcodeLayerIndex(Math.max(preview.totalLayers - 1, 0));
  }, [preview, totalSteps]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!playing || totalSteps === 0) return;

    const intervalMs = Math.max(60, Math.round(220 / playbackSpeed));
    const timer = window.setInterval(() => {
      setCurrentStep((prev) => {
        if (prev >= totalSteps) {
          setPlaying(false);
          return totalSteps;
        }
        return prev + 1;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [playing, playbackSpeed, totalSteps]);

  useEffect(() => {
    if (!preview || totalSteps === 0) return;
    const nextLayerIndex =
      currentStep <= 0
        ? 0
        : orderedPaths[Math.min(currentStep, totalSteps) - 1]?.layerIndex ?? 0;
    if (ctx.gcodeLayerIndex !== nextLayerIndex) {
      ctx.setGcodeLayerIndex(nextLayerIndex);
    }
  }, [currentStep, totalSteps, orderedPaths]); // eslint-disable-line react-hooks/exhaustive-deps

  const currentPath =
    currentStep > 0 ? orderedPaths[Math.min(currentStep, totalSteps) - 1] ?? null : null;

  const typeRows = useMemo(() => {
    if (!preview) return [];
    return [...preview.allTypes]
      .map((type) => {
        const stats = preview.stats[type];
        return {
          type,
          label: getTypeLabel(type),
          color: getTypeColor(type),
          time: stats?.time || 0,
          percentage:
            preview.totalTime > 0 ? ((stats?.time || 0) / preview.totalTime) * 100 : 0,
          length: stats?.length || 0,
          mass: stats?.mass || 0,
          visible: ctx.gcodeVisibleTypes.has(type),
        };
      })
      .sort((a, b) => b.time - a.time);
  }, [preview, ctx.gcodeVisibleTypes]);

  const colorSchemeRows = useMemo(
    () => buildPreviewColorSchemeRows(preview, ctx.gcodeVisibleTypes, colorMode),
    [preview, ctx.gcodeVisibleTypes, colorMode]
  );

  const totalLayers = preview?.totalLayers || 0;
  const currentLayerIndex = currentPath?.layerIndex ?? Math.max(totalLayers - 1, 0);
  const currentLayerZ = currentPath?.z ?? preview?.layers[currentLayerIndex]?.z ?? 0;
  const currentPosition = currentPath?.end ?? [0, 0, 0];
  const currentSpeed =
    currentPath && currentPath.time > 0 ? currentPath.length / currentPath.time : 0;
  const filamentLengthM = (preview?.totalExtrusion || 0) / 1000;
  const filamentCost =
    ((preview?.totalMass || 0) / 1000) * DEFAULT_FILAMENT_COST_PER_KG;
  const travelVisible = ctx.gcodeVisibleTypes.has("TRAVEL");

  const setLayerIndex = (layerIndex: number) => {
    if (!preview) return;
    setPlaying(false);

    const clamped = Math.max(0, Math.min(preview.totalLayers - 1, layerIndex));
    const lastIndexInLayer =
      orderedPaths.findLastIndex((path) => path.layerIndex === clamped) + 1;
    setCurrentStep(lastIndexInLayer > 0 ? lastIndexInLayer : 0);
    ctx.setGcodeLayerIndex(clamped);
  };

  const seekStep = (step: number) => {
    if (!preview) return;
    setPlaying(false);
    setCurrentStep(Math.max(0, Math.min(totalSteps, step)));
  };

  const togglePlayback = () => {
    if (totalSteps === 0) return;
    if (currentStep >= totalSteps) {
      setCurrentStep(0);
      setPlaying(true);
      return;
    }
    setPlaying((prev) => !prev);
  };

  const resetPlayback = () => {
    setPlaying(false);
    setCurrentStep(totalSteps);
  };

  const stepBy = (delta: number) => {
    seekStep(currentStep + delta);
  };

  const toggleTravel = () => {
    ctx.toggleGcodeType("TRAVEL");
  };

  return {
    preview,
    orderedPaths,
    typeRows,
    colorSchemeRows,
    totalSteps,
    currentStep,
    currentPath,
    currentLayerIndex,
    currentLayerZ,
    currentPosition,
    currentSpeed,
    filamentLengthM,
    filamentCost,
    showToolpath,
    setShowToolpath,
    showNozzle,
    setShowNozzle,
    travelVisible,
    playing,
    togglePlayback,
    resetPlayback,
    seekStep,
    stepBy,
    playbackSpeed,
    playbackSpeeds: PLAYBACK_SPEEDS,
    setPlaybackSpeed,
    colorMode,
    setColorMode,
    setLayerIndex,
    toggleTravel,
  };
}
