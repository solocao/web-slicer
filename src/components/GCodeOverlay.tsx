"use client";

import { useRef, useEffect } from "react";
import * as THREE from "three";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import {
  getPreviewColorScale,
  getPreviewPathColor,
  type PreviewColorMode,
} from "@/lib/gcode-color-modes";
import { getTypeLineWidth } from "@/lib/gcode-types";
import type { ParsedGCode } from "@/lib/gcode-types";
import { useApp } from "@/context/AppContext";

interface GCodeOverlayProps {
  preview: ParsedGCode;
  currentStep: number;
  showToolpath: boolean;
  showNozzle: boolean;
  colorMode: PreviewColorMode;
  offsetX: number;
  offsetZ: number;
}

// Opacity per layer relative to current layer
const BELOW_LAYER_OPACITY = 0.22;
const CURRENT_LAYER_OPACITY = 1.0;
const ABOVE_LAYER_OPACITY = 0.0;
const PREVIEW_NOZZLE_Z_OFFSET = 3.2;
export const DEFAULT_GCODE_PREVIEW_OFFSET_X = -20;
export const DEFAULT_GCODE_PREVIEW_OFFSET_Z = 20;

/**
 * Renders g-code toolpaths as colored 3D lines with real pixel widths.
 * The whole overlay is rotated -90° around X so printer Z maps to scene Y,
 * matching the rotated model preview.
 */
export default function GCodeOverlay({
  preview,
  currentStep,
  showToolpath,
  showNozzle,
  colorMode,
  offsetX,
  offsetZ,
}: GCodeOverlayProps) {
  const ctx = useApp();
  const rootRef = useRef<THREE.Group | null>(null);
  const nozzleRef = useRef<THREE.Group | null>(null);
  // layerIndex -> type -> materials
  const materialsRef = useRef<Map<number, Map<string, LineMaterial[]>>>(new Map());
  const pathRefs = useRef<
    {
      globalIndex: number;
      layerIndex: number;
      type: string;
      line: Line2;
      end: [number, number, number];
    }[]
  >([]);

  // Build / rebuild lines when preview data changes
  useEffect(() => {
    const scene = ctx.sceneRef.current;
    if (!scene || !preview) return;

    disposeRoot();

    const root = new THREE.Group();
    root.name = "gcode-overlay";
    // Rotate so g-code Z (printer up) aligns with scene Y (Three.js up)
    root.rotation.x = -Math.PI / 2;
    const plate = ctx.plates[ctx.currentPlate];
    const defaultBedCenterX = ctx.bedWidth / 2;
    const defaultBedCenterZ = -ctx.bedDepth / 2;
    const targetCenterX = plate?.bedCenterX ?? defaultBedCenterX;
    const targetCenterZ = plate?.bedCenterZ ?? defaultBedCenterZ;
    // G-code coordinates are already expressed in bed space:
    // X maps directly to world X, Y maps to world Z after the -90deg X rotation.
    // Only shift by the delta between the default machine bed center and the
    // currently selected plate center; do not re-center by the preview bbox.
    root.position.set(targetCenterX - defaultBedCenterX + offsetX, 0, targetCenterZ - defaultBedCenterZ + offsetZ);

    rootRef.current = root;

    const layerMaterials = new Map<number, Map<string, LineMaterial[]>>();
    const nextPathRefs: {
      globalIndex: number;
      layerIndex: number;
      type: string;
      line: Line2;
      end: [number, number, number];
    }[] = [];
    const renderer = scene.userData.renderer as THREE.WebGLRenderer | undefined;
    const resolution = renderer
      ? renderer.getSize(new THREE.Vector2())
      : new THREE.Vector2(1024, 768);
    const colorScale = getPreviewColorScale(preview, colorMode);
    let globalIndex = 0;

    preview.layers.forEach((layer, layerIndex) => {
      const typeMaterials = new Map<string, LineMaterial[]>();
      layerMaterials.set(layerIndex, typeMaterials);

      for (const path of layer.paths) {
        const type = path.type;
        const color = new THREE.Color(getPreviewPathColor(path, colorMode, colorScale));
        const lineWidth = getTypeLineWidth(type);
        const materials = typeMaterials.get(type) || [];
        typeMaterials.set(type, materials);
        if (path.points.length < 6) continue;

        const geometry = new LineGeometry();
        geometry.setPositions(path.points);

        const material = new LineMaterial({
          color,
          linewidth: lineWidth,
          transparent: true,
          opacity: CURRENT_LAYER_OPACITY,
          depthTest: true,
          resolution,
        });
        materials.push(material);

        const line = new Line2(geometry, material);
        line.userData.gcodeType = type;
        line.userData.layerIndex = layerIndex;
        line.userData.layerZ = layer.z;
        line.visible = ctx.gcodeVisibleTypes.has(type);

        nextPathRefs.push({
          globalIndex,
          layerIndex,
          type,
          line,
          end: path.end,
        });
        globalIndex += 1;
        root.add(line);
      }
    });

    const nozzle = createPreviewNozzle();
    nozzle.visible = false;
    nozzle.renderOrder = 8;
    root.add(nozzle);

    nozzleRef.current = nozzle;
    pathRefs.current = nextPathRefs;
    materialsRef.current = layerMaterials;
    scene.add(root);

    updatePathVisibility(ctx.gcodeLayerIndex, currentStep, showToolpath, showNozzle);

    return () => {
      disposeRoot();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preview, colorMode, ctx.currentPlate, ctx.plates, ctx.bedWidth, ctx.bedDepth, offsetX, offsetZ]);

  // Update visibility when visible types change
  useEffect(() => {
    updatePathVisibility(ctx.gcodeLayerIndex, currentStep, showToolpath, showNozzle);
  }, [ctx.gcodeVisibleTypes, ctx.gcodeLayerIndex, currentStep, showToolpath, showNozzle]);

  // Update opacity when active layer changes
  useEffect(() => {
    updatePathVisibility(ctx.gcodeLayerIndex, currentStep, showToolpath, showNozzle);
  }, [ctx.gcodeLayerIndex, currentStep, showToolpath, showNozzle]);

  function updatePathVisibility(
    activeLayer: number,
    activeStep: number,
    toolpathVisible: boolean,
    nozzleVisible: boolean
  ) {
    const mats = materialsRef.current;
    const maxLayer = activeLayer >= 0 ? activeLayer : preview.totalLayers - 1;
    const effectiveStep =
      activeStep >= 0 ? Math.min(activeStep, pathRefs.current.length) : pathRefs.current.length;

    for (const [layerIndex, typeMaterials] of mats.entries()) {
      let opacity = CURRENT_LAYER_OPACITY;
      if (activeLayer >= 0) {
        if (layerIndex < activeLayer) opacity = BELOW_LAYER_OPACITY;
        else if (layerIndex > activeLayer) opacity = ABOVE_LAYER_OPACITY;
      }

      for (const materials of typeMaterials.values()) {
        for (const material of materials) {
          material.opacity = opacity;
        }
      }
    }

    pathRefs.current.forEach((entry) => {
      entry.line.visible =
        toolpathVisible &&
        entry.layerIndex <= maxLayer &&
        entry.globalIndex < effectiveStep &&
        ctx.gcodeVisibleTypes.has(entry.type);
    });

    if (!nozzleRef.current) return;
    const currentPath =
      effectiveStep > 0 ? pathRefs.current[Math.min(effectiveStep, pathRefs.current.length) - 1] : null;
    nozzleRef.current.visible =
      Boolean(currentPath) &&
      nozzleVisible &&
      toolpathVisible &&
      (currentPath?.layerIndex ?? 0) <= maxLayer;
    if (currentPath) {
      nozzleRef.current.position.set(
        currentPath.end[0],
        currentPath.end[1],
        currentPath.end[2] + PREVIEW_NOZZLE_Z_OFFSET
      );
    }
  }

  function disposeRoot() {
    const scene = ctx.sceneRef.current;
    if (rootRef.current) {
      scene?.remove(rootRef.current);
      rootRef.current.traverse((child) => {
        if (child instanceof Line2) {
          child.geometry?.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material?.dispose();
          }
        }
      });
      rootRef.current = null;
    }
    materialsRef.current = new Map();
    pathRefs.current = [];
    nozzleRef.current = null;
  }

  return null;
}

function createPreviewNozzle() {
  const nozzle = new THREE.Group();

  const shellMaterial = new THREE.MeshStandardMaterial({
    color: 0xd9dce3,
    roughness: 0.55,
    metalness: 0.15,
  });
  const accentMaterial = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 0.1,
    roughness: 0.35,
    metalness: 0.25,
  });
  const nozzleMaterial = new THREE.MeshStandardMaterial({
    color: 0x8a94a6,
    roughness: 0.3,
    metalness: 0.7,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(9, 7, 12), shellMaterial);
  body.position.set(0, 0, 8);
  nozzle.add(body);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 1.6, 24), accentMaterial);
  cap.rotation.x = Math.PI / 2;
  cap.position.set(0, 0, 14.2);
  nozzle.add(cap);

  const throat = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.95, 4.5, 18), nozzleMaterial);
  throat.rotation.x = Math.PI / 2;
  throat.position.set(0, 0, 2.7);
  nozzle.add(throat);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.4, 18), nozzleMaterial);
  tip.rotation.x = -Math.PI / 2;
  tip.position.set(0, 0, -1.1);
  nozzle.add(tip);

  const guardLeft = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.8, 5.8), accentMaterial);
  guardLeft.position.set(-4.2, 0, 7.4);
  nozzle.add(guardLeft);

  const guardRight = guardLeft.clone();
  guardRight.position.x = 4.2;
  nozzle.add(guardRight);

  return nozzle;
}
