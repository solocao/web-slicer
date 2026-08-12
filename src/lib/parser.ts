import * as THREE from "three";
import type { MeshData, ComponentRef } from "./types";

export function normalizePath(p: string): string {
  return p.replace(/^\//, "");
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  hex = hex.replace("#", "");
  return {
    r: parseInt(hex.substring(0, 2), 16) / 255,
    g: parseInt(hex.substring(2, 4), 16) / 255,
    b: parseInt(hex.substring(4, 6), 16) / 255,
  };
}

/** 3MF 列优先 3×4 矩阵 -> THREE.Matrix4 */
export function parse3mfMatrix(str: string): THREE.Matrix4 {
  const nums = str
    .trim()
    .split(/\s+/)
    .map(parseFloat)
    .filter((n) => !isNaN(n));
  if (nums.length !== 12) return new THREE.Matrix4().identity();
  const m = new THREE.Matrix4();
  m.set(
    nums[0], nums[3], nums[6], nums[9],
    nums[1], nums[4], nums[7], nums[10],
    nums[2], nums[5], nums[8], nums[11],
    0, 0, 0, 1
  );
  return m;
}

/** 解析 project_settings.config 中的耗材颜色 */
export function parseFilamentColors(configText: string): string[] {
  try {
    const proj = JSON.parse(configText);
    const colors = proj.filament_colour || proj.filament_multi_colour || [];
    if (Array.isArray(colors) && colors.length > 0) {
      return colors.map((c: unknown) => String(c));
    }
  } catch {
    const m = configText.match(/filament_colour[^\]]*\[[^\]]*\]/);
    if (m) {
      const colors = [...m[0].matchAll(/#?[0-9A-Fa-f]{6}/g)].map((x) => x[0]);
      if (colors.length) return colors;
    }
  }
  return ["#d4a056"];
}

/** 遍历 XML 元素直接子节点（避免 querySelector 命名空间问题） */
function* childElements(el: Element, localName?: string): Generator<Element> {
  for (const child of el.children) {
    if (!localName || child.localName === localName) yield child;
  }
}

/** 获取属性，兼容命名空间前缀（如 p:path） */
function getAttr(el: Element, name: string): string | null {
  return el.getAttribute(name) || el.getAttribute(name.split(":").pop() || name);
}

/** 解析 3dmodel.model — 获取 resources 和 build transforms */
export function parse3dmodel(xmlText: string) {
  const doc = new DOMParser().parseFromString(xmlText, "application/xml");
  const resourceMap = new Map<number, ComponentRef[]>();
  const resources = doc.documentElement.querySelector("resources") ||
    [...childElements(doc.documentElement)].find((e) => e.localName === "resources") ||
    null;

  if (resources) {
    for (const objEl of childElements(resources, "object")) {
      const objId = parseInt(getAttr(objEl, "id") || "0");
      const components: ComponentRef[] = [];
      for (const compEl of objEl.querySelectorAll("component")) {
        const path = getAttr(compEl, "p:path") || getAttr(compEl, "path") || "";
        const subObjId = parseInt(getAttr(compEl, "objectid") || "0");
        const tfStr = getAttr(compEl, "transform") || "1 0 0 0 1 0 0 0 1 0 0 0";
        components.push({ path, objectId: subObjId, transform: parse3mfMatrix(tfStr) });
      }
      resourceMap.set(objId, components);
    }
  }

  const buildTransforms = new Map<number, THREE.Matrix4>();
  const build = doc.documentElement.querySelector("build") ||
    [...childElements(doc.documentElement)].find((e) => e.localName === "build") ||
    null;
  if (build) {
    for (const itemEl of build.querySelectorAll("item")) {
      const objId = parseInt(getAttr(itemEl, "objectid") || "0");
      const tfStr = getAttr(itemEl, "transform") || "1 0 0 0 1 0 0 0 1 0 0 0";
      if (!buildTransforms.has(objId)) {
        buildTransforms.set(objId, parse3mfMatrix(tfStr));
      }
    }
  }
  return { resourceMap, buildTransforms };
}

/** 解析外部 .model 网格 */
export function parseExternalModelMesh(xmlText: string): MeshData[] {
  const doc = new DOMParser().parseFromString(xmlText, "application/xml");
  const meshes: MeshData[] = [];
  const resources = doc.documentElement.querySelector("resources") ||
    [...childElements(doc.documentElement)].find((e) => e.localName === "resources") ||
    null;
  if (!resources) return meshes;

  for (const objEl of childElements(resources, "object")) {
    const objId = parseInt(getAttr(objEl, "id") || "0");
    const meshEl = [...childElements(objEl, "mesh")][0];
    if (!meshEl) continue;

    const verticesEl = [...childElements(meshEl, "vertices")][0];
    const vEls = verticesEl ? [...childElements(verticesEl, "vertex")] : [];
    const positions = new Float32Array(vEls.length * 3);
    for (let i = 0; i < vEls.length; i++) {
      positions[i * 3] = parseFloat(getAttr(vEls[i], "x") || "0");
      positions[i * 3 + 1] = parseFloat(getAttr(vEls[i], "y") || "0");
      positions[i * 3 + 2] = parseFloat(getAttr(vEls[i], "z") || "0");
    }

    const trianglesEl = [...childElements(meshEl, "triangles")][0];
    const tEls = trianglesEl ? [...childElements(trianglesEl, "triangle")] : [];
    const indices = new Uint32Array(tEls.length * 3);
    for (let i = 0; i < tEls.length; i++) {
      indices[i * 3] = parseInt(getAttr(tEls[i], "v1") || "0");
      indices[i * 3 + 1] = parseInt(getAttr(tEls[i], "v2") || "0");
      indices[i * 3 + 2] = parseInt(getAttr(tEls[i], "v3") || "0");
    }

    meshes.push({ vertices: positions, indices, objectId: objId, triangleCount: tEls.length });
  }
  return meshes;
}

/** 解析 model_settings.config 获取盘定义 */
export function parsePlatesFromConfig(configText: string): { index: number; objectIds: number[] }[] {
  const plates: { index: number; objectIds: number[] }[] = [];
  const plateRegex = /<plate>([\s\S]*?)<\/plate>/g;
  let match;
  while ((match = plateRegex.exec(configText)) !== null) {
    const content = match[1];
    const pidMatch = content.match(/plater_id["\s=]+value="(\d+)"/);
    const idx = pidMatch ? parseInt(pidMatch[1]) : plates.length + 1;
    const objIds = [...content.matchAll(/object_id["\s=]+value="(\d+)"/g)].map(
      (m) => parseInt(m[1])
    );
    plates.push({ index: idx, objectIds: objIds });
  }
  return plates;
}

/** 解析 model_settings.config 中 assemble_item 的盘内变换 */
export function parseAssembleFromConfig(configText: string): Map<number, THREE.Matrix4> {
  const map = new Map<number, THREE.Matrix4>();
  const assembleRegex =
    /<assemble_item[^>]*object_id="(\d+)"[^>]*transform="([^"]+)"[^>]*\/>/g;
  let match;
  while ((match = assembleRegex.exec(configText)) !== null) {
    const objId = parseInt(match[1], 10);
    if (Number.isNaN(objId) || map.has(objId)) continue;
    map.set(objId, parse3mfMatrix(match[2]));
  }
  return map;
}

/** 解析 model_settings.config 获取每个 object 的分色信息 */
export function parseObjectParts(configText: string) {
  const map = new Map<number, { extruder: number | null; parts: { extruder: number | null; faces: number }[] }>();
  const objectRegex = /<object\s+id="(\d+)"[^>]*>([\s\S]*?)<\/object>/g;
  let match;
  while ((match = objectRegex.exec(configText)) !== null) {
    const oid = parseInt(match[1]);
    const inner = match[2];
    const objExtruderMatch = inner.match(/<metadata\s+key="extruder"\s+value="(\d+)"/);
    const objExtruder = objExtruderMatch ? parseInt(objExtruderMatch[1]) : null;

    const parts: { extruder: number | null; faces: number }[] = [];
    const partRegex = /<part\s+id="\d+"[^>]*>([\s\S]*?)<\/part>/g;
    let pmatch;
    while ((pmatch = partRegex.exec(inner)) !== null) {
      const pinner = pmatch[1];
      const pe = pinner.match(/<metadata\s+key="extruder"\s+value="(\d+)"/);
      const fc = pinner.match(/face_count="(\d+)"/);
      parts.push({
        extruder: pe ? parseInt(pe[1]) : objExtruder,
        faces: fc ? parseInt(fc[1]) : 0,
      });
    }
    map.set(oid, { extruder: objExtruder, parts });
  }
  return map;
}

/** 获取热床尺寸 */
export function parseBedSize(projText: string): number {
  try {
    const proj = JSON.parse(projText);
    if (Array.isArray(proj.printable_area) && proj.printable_area.length >= 2) {
      const last = proj.printable_area[proj.printable_area.length - 1];
      const m = last.match(/(\d+)x(\d+)/);
      if (m) return Math.max(parseInt(m[1]), parseInt(m[2]));
    }
  } catch {
    const m = projText.match(/printable_area[^"]*"(\d+)x(\d+)"/);
    if (m) return Math.max(parseInt(m[1]), parseInt(m[2]));
  }
  return 256;
}

/** 解析 project_settings.config 中的打印区域与高度 */
export function parseProjectMachineGeometry(projText: string): {
  bedWidth: number;
  bedDepth: number;
  printableHeight: number | null;
} | null {
  try {
    const proj = JSON.parse(projText);
    const areaField = proj.printable_area;
    const areaRaw = Array.isArray(areaField) ? areaField.join(",") : String(areaField || "");
    if (!areaRaw) return null;

    const points = areaRaw.split(",").map((point) => {
      const [x, y] = point.split("x").map((value) => parseFloat(value));
      return { x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : 0 };
    });
    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);
    const bedWidth = Math.max(...xs) - Math.min(...xs);
    const bedDepth = Math.max(...ys) - Math.min(...ys);
    if (!(bedWidth > 0 && bedDepth > 0)) return null;

    const printableHeight =
      typeof proj.printable_height === "number" && Number.isFinite(proj.printable_height)
        ? proj.printable_height
        : null;

    return { bedWidth, bedDepth, printableHeight };
  } catch {
    return null;
  }
}
