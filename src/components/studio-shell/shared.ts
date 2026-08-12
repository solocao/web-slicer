"use client";

import * as THREE from "three";

export type PlateObjectSummary = {
  objId: number;
  count: number;
};

export const PLATE_TYPES = [
  { value: "pei-textured", label: "PEI 纹理", desc: "哑光质感，强附着" },
  { value: "smooth-pei", label: "PEI 光面", desc: "更平整的首层表面" },
  { value: "engineering", label: "工程板", desc: "适合高温与工程材料" },
] as const;

export type BuildPlateType = (typeof PLATE_TYPES)[number]["value"];
export type StudioTheme = "dark" | "light";

export function platePreviewClass(type: BuildPlateType) {
  switch (type) {
    case "smooth-pei":
      return "bg-[linear-gradient(180deg,#d8d0c4_0%,#c8bfaf_100%)]";
    case "engineering":
      return "bg-[linear-gradient(180deg,#7d838d_0%,#666d78_100%)]";
    case "pei-textured":
    default:
      return "bg-[linear-gradient(180deg,#b7b0a4_0%,#9e988b_100%)]";
  }
}

export function platePreviewOverlayClass(type: BuildPlateType) {
  switch (type) {
    case "smooth-pei":
      return "bg-[radial-gradient(circle_at_30%_28%,rgba(255,255,255,0.22),transparent_38%),linear-gradient(135deg,rgba(255,255,255,0.08),transparent_42%)]";
    case "engineering":
      return "bg-[radial-gradient(circle_at_30%_28%,rgba(255,255,255,0.14),transparent_36%),linear-gradient(135deg,rgba(255,255,255,0.06),transparent_42%)]";
    case "pei-textured":
    default:
      return "bg-[radial-gradient(circle_at_30%_28%,rgba(255,255,255,0.16),transparent_36%),repeating-linear-gradient(135deg,rgba(0,0,0,0.07)_0px,rgba(0,0,0,0.07)_2px,transparent_2px,transparent_7px)]";
  }
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0s";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function formatModelSize(
  modelInfo: { sizeX: number; sizeY: number; sizeZ: number } | null
): string | null {
  if (
    !modelInfo ||
    !Number.isFinite(modelInfo.sizeX) ||
    !Number.isFinite(modelInfo.sizeY) ||
    !Number.isFinite(modelInfo.sizeZ)
  ) {
    return null;
  }
  return `${modelInfo.sizeX.toFixed(0)}×${modelInfo.sizeY.toFixed(0)}×${modelInfo.sizeZ.toFixed(0)}mm`;
}

export function renderPlateThumbnail(
  plate: {
    group: THREE.Group | null;
    bedCenterX?: number;
    bedCenterZ?: number;
    bedSize?: number;
  },
  theme: StudioTheme
): string | null {
  if (!plate.group) return null;

  const size = Math.max(plate.bedSize ?? 256, 64);
  const centerX = plate.bedCenterX ?? size / 2;
  const centerZ = plate.bedCenterZ ?? -size / 2;
  const scene = new THREE.Scene();
  const clone = plate.group.clone(true);
  const bounds = new THREE.Box3().setFromObject(clone);
  const hasGeometry = Number.isFinite(bounds.min.x) && !bounds.isEmpty();
  const focus = hasGeometry
    ? bounds.getCenter(new THREE.Vector3())
    : new THREE.Vector3(centerX, 0, centerZ);
  const spanX = hasGeometry ? Math.max(bounds.max.x - bounds.min.x, 1) : size;
  const spanZ = hasGeometry ? Math.max(bounds.max.z - bounds.min.z, 1) : size;
  const dominantSpan = Math.max(spanX, spanZ);
  const framedSize = Math.min(size, Math.max(42, dominantSpan * 1.45));

  const camera = new THREE.OrthographicCamera(
    -framedSize / 2,
    framedSize / 2,
    framedSize / 2,
    -framedSize / 2,
    0.1,
    size * 6
  );
  camera.position.set(focus.x, Math.max(size * 2.2, framedSize * 3), focus.z);
  camera.up.set(0, 0, -1);
  camera.lookAt(focus.x, 0, focus.z);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(96, 96, false);
  renderer.setPixelRatio(1);

  const ambient = new THREE.AmbientLight(0xffffff, 1.05);
  const directional = new THREE.DirectionalLight(0xffffff, 0.5);
  directional.position.set(
    focus.x + framedSize * 0.35,
    size * 1.6,
    focus.z + framedSize * 0.28
  );
  scene.add(ambient, directional);

  const bedColor = theme === "dark" ? 0x15171b : 0xf4f6f8;
  const gridCenter = theme === "dark" ? 0x4b5563 : 0xc2c8d0;
  const gridSub = theme === "dark" ? 0x272a31 : 0xe2e8f0;

  const bed = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ color: bedColor })
  );
  bed.rotation.x = -Math.PI / 2;
  bed.position.set(centerX, -0.02, centerZ);
  scene.add(bed);

  const grid = new THREE.GridHelper(
    size,
    Math.max(Math.round(size / 16), 8),
    gridCenter,
    gridSub
  );
  grid.position.set(centerX, 0.02, centerZ);
  scene.add(grid);

  scene.add(clone);
  renderer.render(scene, camera);
  const dataUrl = renderer.domElement.toDataURL("image/png");
  renderer.dispose();
  return dataUrl;
}

export function themeClasses(theme: StudioTheme) {
  return theme === "dark"
    ? {
        app: "bg-[#0f1115] text-slate-100",
        title: "bg-[#16181d] border-white/10",
        panel: "bg-[#16181d] border-white/10",
        panelAlt: "bg-white/5 border-white/10",
        panelSoft: "bg-white/5",
        hover: "hover:bg-white/10",
        muted: "text-slate-400",
        subtle: "text-slate-500",
        input: "bg-white/5 border-white/10 text-slate-100",
        pill: "bg-white/5 border-white/10 text-slate-200",
        tabActive: "bg-white/10 text-white",
        tabIdle: "text-slate-400 hover:text-white hover:bg-white/5",
        viewerWrap: "bg-[#f1f5f9]",
      }
    : {
        app: "bg-[#f3f5f8] text-[#111827]",
        title: "bg-white border-[#e5e7eb]",
        panel: "bg-white border-[#e5e7eb]",
        panelAlt: "bg-[#f8fafc] border-[#e5e7eb]",
        panelSoft: "bg-[#f8fafc]",
        hover: "hover:bg-gray-100",
        muted: "text-gray-500",
        subtle: "text-gray-400",
        input: "bg-white border-[#e5e7eb] text-gray-800",
        pill: "bg-white border-[#e5e7eb] text-gray-700",
        tabActive: "bg-[#10b981]/10 text-[#10b981]",
        tabIdle: "text-gray-500 hover:text-gray-900 hover:bg-gray-100",
        viewerWrap: "bg-[#f1f5f9]",
      };
}

export type StudioThemeClasses = ReturnType<typeof themeClasses>;
