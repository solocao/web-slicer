"use client";

import { useRef, useEffect } from "react";
import * as THREE from "three";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { getTypeColor, getTypeLineWidth } from "@/lib/gcode-types";
import type { ParsedGCode } from "@/lib/gcode-types";
import { useApp } from "@/context/AppContext";

interface GCodeOverlayProps {
  preview: ParsedGCode;
}

// Opacity per layer relative to current layer
const BELOW_LAYER_OPACITY = 0.22;
const CURRENT_LAYER_OPACITY = 1.0;
const ABOVE_LAYER_OPACITY = 0.0;

/**
 * Renders g-code toolpaths as colored 3D lines with real pixel widths.
 * The whole overlay is rotated -90° around X so printer Z maps to scene Y,
 * matching the rotated model preview.
 */
export default function GCodeOverlay({ preview }: GCodeOverlayProps) {
  const ctx = useApp();
  const rootRef = useRef<THREE.Group | null>(null);
  // layerIndex -> type -> materials
  const materialsRef = useRef<Map<number, Map<string, LineMaterial[]>>>(new Map());

  // Build / rebuild lines when preview data changes
  useEffect(() => {
    const scene = ctx.sceneRef.current;
    if (!scene || !preview) return;

    disposeRoot();

    const root = new THREE.Group();
    root.name = "gcode-overlay";
    // Rotate so g-code Z (printer up) aligns with scene Y (Three.js up)
    root.rotation.x = -Math.PI / 2;
    rootRef.current = root;

    const layerMaterials = new Map<number, Map<string, LineMaterial[]>>();
    const renderer = scene.userData.renderer as THREE.WebGLRenderer | undefined;
    const resolution = renderer
      ? renderer.getSize(new THREE.Vector2())
      : new THREE.Vector2(1024, 768);

    preview.layers.forEach((layer, layerIndex) => {
      const typeMaterials = new Map<string, LineMaterial[]>();
      layerMaterials.set(layerIndex, typeMaterials);

      for (const [type, polylines] of Object.entries(layer.polylines)) {
        const color = new THREE.Color(getTypeColor(type));
        const lineWidth = getTypeLineWidth(type);
        const materials: LineMaterial[] = [];
        typeMaterials.set(type, materials);

        for (const polyline of polylines) {
          if (polyline.length < 6) continue; // need at least 2 points

          const geometry = new LineGeometry();
          geometry.setPositions(polyline);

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

          root.add(line);
        }
      }
    });

    materialsRef.current = layerMaterials;
    scene.add(root);

    updateLayerOpacity(ctx.gcodeLayerIndex);

    return () => {
      disposeRoot();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preview]);

  // Update visibility when visible types change
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    root.traverse((child) => {
      if (child instanceof Line2) {
        const type = child.userData.gcodeType as string;
        child.visible = ctx.gcodeVisibleTypes.has(type);
      }
    });
  }, [ctx.gcodeVisibleTypes]);

  // Update opacity when active layer changes
  useEffect(() => {
    updateLayerOpacity(ctx.gcodeLayerIndex);
  }, [ctx.gcodeLayerIndex]);

  function updateLayerOpacity(activeLayer: number) {
    const mats = materialsRef.current;
    if (mats.size === 0) return;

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
  }

  return null;
}
