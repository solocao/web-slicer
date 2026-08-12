"use client";

import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import {
  formatModelSize,
  renderPlateThumbnail,
  themeClasses,
  type PlateObjectSummary,
} from "@/components/studio-shell/shared";
import { mat12To4 } from "@/lib/transform";

export function useStudioShellState() {
  const ctx = useApp();
  const [plateThumbs, setPlateThumbs] = useState<Record<number, string>>({});

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", ctx.theme);
  }, [ctx.theme]);

  useEffect(() => {
    let cancelled = false;
    const nextThumbs: Record<number, string> = {};

    for (const plate of ctx.plates) {
      const dataUrl = renderPlateThumbnail(plate, ctx.theme);
      if (dataUrl) {
        nextThumbs[plate.index] = dataUrl;
      }
    }

    if (!cancelled) {
      setPlateThumbs(nextThumbs);
    }

    return () => {
      cancelled = true;
    };
  }, [ctx.plates, ctx.theme]);

  const t = themeClasses(ctx.theme);
  const currentPlateData = ctx.plates[ctx.currentPlate] || null;
  const currentPlateIndex = currentPlateData?.index;
  const currentLayout = currentPlateIndex != null ? ctx.plateLayouts[currentPlateIndex] : null;
  const isCurrentPlateEmpty = !currentLayout || currentLayout.instances.length === 0;

  const currentObjects = useMemo<PlateObjectSummary[]>(() => {
    if (!currentLayout) return [];
    const countMap = new Map<number, number>();
    currentLayout.instances.forEach((item) => {
      countMap.set(item.objId, (countMap.get(item.objId) || 0) + 1);
    });
    return [...countMap.entries()].map(([objId, count]) => ({ objId, count }));
  }, [currentLayout]);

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

  const selectedMachineModel = ctx.selectedMachine?.printer_model || "";
  const selectedNozzle = ctx.selectedMachine?.nozzle_diameter?.[0] || "0.4";

  const handleMachineModelChange = (model: string) => {
    if (model === "__empty__") {
      ctx.setSliceParam("machine", "");
      return;
    }

    const variants = machineGroups.find(([groupModel]) => groupModel === model)?.[1] || [];
    const nextMachine =
      variants.find((variant) => variant.nozzle === selectedNozzle)?.name ||
      variants[0]?.name ||
      "";

    ctx.setSliceParam("machine", nextMachine);
  };

  const plateTransformSummary = useMemo(() => {
    if (!currentLayout) {
      return {
        position: [0, 0, 0],
        rotation: [0, 0, 0],
        scale: [100, 100, 100],
      };
    }

    const matrix = mat12To4(currentLayout.userMatrix);
    const pos = { x: matrix.elements[12], y: matrix.elements[13], z: matrix.elements[14] };

    return {
      position: [pos.x, pos.y, pos.z],
      rotation: [0, 0, 0],
      scale: [100, 100, 100],
    };
  }, [currentLayout]);

  const canPreview = !!ctx.gcodePreview;
  const fileSize =
    ctx.gcodeList && ctx.gcodeList.length > 0
      ? ctx.gcodeList.reduce((sum, item) => sum + item.size, 0)
      : 0;
  const modelSizeText = formatModelSize(ctx.modelInfo);
  const sliceDisabled =
    !ctx.sliceEnabled ||
    !ctx.currentFile ||
    !ctx.sliceParams.machine ||
    !ctx.sliceParams.process ||
    !ctx.sliceParams.filament;
  const currentPlateLabel = currentPlateData ? `盘 ${currentPlateData.index}` : "等待导入";

  return {
    ctx,
    t,
    plateThumbs,
    currentPlateData,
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
  };
}
