"use client";

import * as THREE from "three";
import { mat12To4 } from "@/lib/transform";

export type ViewFacePreset =
  | "front"
  | "back"
  | "left"
  | "right"
  | "top"
  | "bottom"
  | "iso";

export type ViewCubeFaceStyle = "top" | "front" | "side";

export const MODEL_TO_VIEWER_ROTATION = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
export const VIEWER_TO_MODEL_ROTATION = new THREE.Matrix4().makeRotationX(Math.PI / 2);

export const VIEW_CUBE_FACE_MAP: Record<number, ViewFacePreset> = {
  0: "right",
  1: "left",
  2: "top",
  3: "bottom",
  4: "front",
  5: "back",
};

export function createGridTexture(
  theme: "dark" | "light",
  widthMm: number,
  depthMm: number
) {
  const maxPixels = 2048;
  const aspect = Math.max(widthMm, 1) / Math.max(depthMm, 1);
  const canvas = document.createElement("canvas");
  canvas.width = aspect >= 1 ? maxPixels : Math.max(512, Math.round(maxPixels * aspect));
  canvas.height = aspect >= 1 ? Math.max(512, Math.round(maxPixels / aspect)) : maxPixels;

  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const minorColor =
    theme === "dark" ? "rgba(255,255,255,0.11)" : "rgba(255,255,255,0.26)";
  const majorColor =
    theme === "dark" ? "rgba(255,255,255,0.15)" : "rgba(255,255,255,0.32)";
  const cellMm = 8;
  const majorEvery = 5;
  const cols = Math.max(1, Math.round(widthMm / cellMm));
  const rows = Math.max(1, Math.round(depthMm / cellMm));
  const stepX = canvas.width / cols;
  const stepY = canvas.height / rows;

  for (let i = 0; i <= cols; i++) {
    const x = Math.round(i * stepX) + 0.5;
    ctx.beginPath();
    ctx.strokeStyle = i % majorEvery === 0 ? majorColor : minorColor;
    ctx.lineWidth = i % majorEvery === 0 ? 1.15 : 1;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }

  for (let i = 0; i <= rows; i++) {
    const y = Math.round(i * stepY) + 0.5;
    ctx.beginPath();
    ctx.strokeStyle = i % majorEvery === 0 ? majorColor : minorColor;
    ctx.lineWidth = i % majorEvery === 0 ? 1.15 : 1;
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

export function disposeMaterial(material: THREE.Material | THREE.Material[]) {
  const materials = Array.isArray(material) ? material : [material];
  for (const mat of materials) {
    for (const value of Object.values(mat as unknown as Record<string, unknown>)) {
      if (value instanceof THREE.Texture) value.dispose();
    }
    mat.dispose();
  }
}

export function disposeObject3D(object: THREE.Object3D) {
  object.traverse((child) => {
    const geometry = (child as { geometry?: THREE.BufferGeometry }).geometry;
    const material = (child as { material?: THREE.Material | THREE.Material[] }).material;
    geometry?.dispose();
    if (material) disposeMaterial(material);
  });
}

export function createViewCubeLabelTexture(
  label: string,
  faceStyle: ViewCubeFaceStyle = "side"
) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const g = canvas.getContext("2d");
  if (!g) return null;

  g.clearRect(0, 0, canvas.width, canvas.height);

  const bgColors: Record<ViewCubeFaceStyle, string> = {
    top: "rgba(16,185,129,0.92)",
    front: "rgba(248,250,252,0.96)",
    side: "rgba(226,232,240,0.92)",
  };
  const textColors: Record<ViewCubeFaceStyle, string> = {
    top: "rgba(255,255,255,0.98)",
    front: "rgba(15,23,42,0.88)",
    side: "rgba(51,65,85,0.82)",
  };
  const borderColors: Record<ViewCubeFaceStyle, string> = {
    top: "rgba(5,150,105,0.35)",
    front: "rgba(148,163,184,0.30)",
    side: "rgba(148,163,184,0.25)",
  };

  const inset = 18;
  const r = 56;
  const x = inset;
  const y = inset;
  const w = canvas.width - inset * 2;
  const h = canvas.height - inset * 2;

  g.fillStyle = bgColors[faceStyle];
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
  g.fill();

  g.strokeStyle = borderColors[faceStyle];
  g.lineWidth = 3;
  g.stroke();

  g.fillStyle = textColors[faceStyle];
  g.font =
    "800 152px system-ui, -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(label, canvas.width / 2, canvas.height / 2 + 10);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

export function createViewCubeMaterial(
  label: string,
  faceStyle: ViewCubeFaceStyle = "side"
) {
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: createViewCubeLabelTexture(label, faceStyle),
    transparent: true,
    opacity: 1,
    roughness: 0.45,
    metalness: 0.08,
  });
}

export function applyUserMatrixToRoot(root: THREE.Group, user12: number[]) {
  const userMatrix = new THREE.Matrix4()
    .multiplyMatrices(MODEL_TO_VIEWER_ROTATION, mat12To4(user12))
    .multiply(VIEWER_TO_MODEL_ROTATION);
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  userMatrix.decompose(position, quaternion, scale);
  root.position.copy(position);
  root.quaternion.copy(quaternion);
  root.scale.copy(scale);
  root.updateMatrixWorld(true);
}

export function makeLabelSprite(text: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const g = canvas.getContext("2d");
  if (g) {
    g.font = "bold 30px system-ui, sans-serif";
    const tw = g.measureText(text).width;
    g.fillStyle = "rgba(15,15,18,0.82)";
    g.beginPath();
    g.roundRect((256 - tw - 28) / 2, 10, tw + 28, 44, 10);
    g.fill();
    g.fillStyle = "#ffffff";
    g.textBaseline = "middle";
    g.fillText(text, 128, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(64, 16, 1);
  return sprite;
}

export function disposeMeasureGroup(group: THREE.Group) {
  group.traverse((object) => {
    const target = object as THREE.Mesh & THREE.Line & THREE.Sprite;
    target.geometry?.dispose?.();
    const material = target.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(material)) material.forEach((item) => item.dispose());
    else material?.dispose?.();
  });
}
