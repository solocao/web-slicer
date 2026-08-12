"use client";

import * as THREE from "three";
import type { PlateData, SliceParams } from "@/lib/types";
import { hexToRgb, normalizePath, parseExternalModelMesh } from "@/lib/parser";

export const SETTINGS_KEY = "3mf-viewer-settings";

export type SafeModelInfo = {
  sizeX: number;
  sizeY: number;
  sizeZ: number;
  facets: number;
  manifold: boolean;
  volume: number;
};

export const DEFAULT_SLICE_PARAMS: SliceParams = {
  machine: "Creality SPARKX i7 0.4 nozzle",
  process: "0.20mm Standard @Creality SPARKX i7 0.4 nozzle",
  filament: "Generic PLA @SPARKX i7-all",
};

export function loadSaved<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    if (saved && typeof saved === "object" && saved[key] && typeof saved[key] === "object") {
      return { ...(fallback as object), ...(saved[key] as object) } as T;
    }
  } catch {
    /* corrupted storage -> fallback */
  }
  return fallback;
}

export function persistSettings(patch: Record<string, unknown>) {
  try {
    const prev = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...prev, ...patch }));
  } catch {
    /* ignore quota / serialization errors */
  }
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function normalizeModelInfo(raw: unknown): SafeModelInfo | null {
  if (!raw || typeof raw !== "object") return null;
  const info = raw as Record<string, unknown>;
  const sizeX = asFiniteNumber(info.sizeX);
  const sizeY = asFiniteNumber(info.sizeY);
  const sizeZ = asFiniteNumber(info.sizeZ);
  if (sizeX === null || sizeY === null || sizeZ === null) return null;

  return {
    sizeX,
    sizeY,
    sizeZ,
    facets: asFiniteNumber(info.facets) ?? 0,
    manifold: Boolean(info.manifold),
    volume: asFiniteNumber(info.volume) ?? 0,
  };
}

export function deriveModelInfoFromPlates(plates: PlateData[]): SafeModelInfo | null {
  const totalBox = new THREE.Box3();
  let hasGeometry = false;

  for (const plate of plates) {
    if (!plate.group) continue;
    const box = new THREE.Box3().setFromObject(plate.group);
    if (box.isEmpty()) continue;
    if (!hasGeometry) {
      totalBox.copy(box);
      hasGeometry = true;
    } else {
      totalBox.union(box);
    }
  }

  if (!hasGeometry) return null;

  const size = totalBox.getSize(new THREE.Vector3());
  return {
    sizeX: size.x,
    sizeY: size.z,
    sizeZ: size.y,
    facets: 0,
    manifold: false,
    volume: 0,
  };
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export function resolveObjectToGroup(
  objId: number,
  resourceMap: Map<number, { path: string; objectId: number; transform: THREE.Matrix4 }[]>,
  fileCache: Map<string, string>,
  objectPartsMap: Map<
    number,
    { extruder: number | null; parts: { extruder: number | null; faces: number }[] }
  >,
  filamentColors: string[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = `object_${objId}`;

  const components = resourceMap.get(objId);
  if (!components) {
    console.warn(`[3mf] 对象 ${objId} 在 resourceMap 中不存在`);
    return group;
  }

  const objMeta = objectPartsMap.get(objId) || { extruder: 1, parts: [] };

  components.forEach((comp, compIdx) => {
    const normPath = normalizePath(comp.path);
    const modelText = fileCache.get(normPath);
    if (!modelText) {
      console.warn(`[3mf] 找不到外部模型文件: ${normPath} (原始: ${comp.path})`);
      return;
    }

    const meshes = parseExternalModelMesh(modelText);
    const targetMesh = meshes.find((mesh) => mesh.objectId === comp.objectId);
    if (!targetMesh) {
      console.warn(
        `[3mf] 在 ${normPath} 中找不到 objectId=${comp.objectId} 的网格，可用:`,
        meshes.map((mesh) => mesh.objectId)
      );
      return;
    }
    console.log(
      `[3mf] 对象 ${objId} -> ${normPath} objId=${comp.objectId}: ${targetMesh.vertices.length / 3} 顶点, ${targetMesh.triangleCount} 三角形`
    );

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(targetMesh.vertices, 3));
    geometry.setIndex(new THREE.BufferAttribute(targetMesh.indices, 1));
    geometry.computeVertexNormals();

    const part = objMeta.parts[compIdx];
    const extruder = (part && part.extruder) || objMeta.extruder || 1;
    const hex = filamentColors[extruder - 1] || "#d4a056";
    const color = hexToRgb(hex);

    const colors = new Float32Array(targetMesh.vertices.length);
    for (let i = 0; i < targetMesh.vertices.length / 3; i++) {
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.02,
      roughness: 0.35,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.objId = objId;
    mesh.userData.subObjId = comp.objectId;
    mesh.userData.extruder = extruder;

    // Keep object templates in local 3MF coordinates.
    // Final build/instance placement is applied later from the shared layout matrices.
    mesh.applyMatrix4(comp.transform);
    group.add(mesh);
  });

  return group;
}
