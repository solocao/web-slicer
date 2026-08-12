import fs from "fs";
import readline from "readline";
import {
  getTypeWidth,
  type ParsedGCode,
  type LayerData,
  type ToolpathPath,
  type TypeStats,
} from "./gcode-types";

// ---- Physical constants for mass estimation (PLA 1.75mm) ----
const FILAMENT_DIAMETER = 1.75; // mm
const FILAMENT_DENSITY = 1.24; // g/cm³
const FILAMENT_AREA = Math.PI * Math.pow(FILAMENT_DIAMETER / 2, 2); // mm²

// ---- Type normalization ----

const TYPE_ALIASES: Record<string, string> = {
  // Walls
  "external perimeter": "WALL-OUTER",
  "outer wall": "WALL-OUTER",
  "internal perimeter": "WALL-INNER",
  "inner wall": "WALL-INNER",
  "overhang wall": "OVERHANG-WALL",
  "overhang perimeter": "OVERHANG-WALL",
  "extra perimeter": "WALL-INNER",

  // Infill
  "internal infill": "INTERNAL-INFILL",
  "sparse infill": "INTERNAL-INFILL",
  "top solid infill": "TOP-SURFACE",
  "top surface": "TOP-SURFACE",
  "bottom solid infill": "BOTTOM-SURFACE",
  "bottom surface": "BOTTOM-SURFACE",
  "internal solid infill": "SOLID-FILL",
  "solid infill": "SOLID-FILL",
  "bridge infill": "BRIDGE",
  "bridge": "BRIDGE",
  "internal bridge": "BRIDGE",
  "over bridge": "BRIDGE",
  "gap fill": "GAP-FILL",
  "gap infill": "GAP-FILL",
  "ironing": "TOP-SURFACE",

  // Support
  "support": "SUPPORT",
  "support interface": "SUPPORT-INTERFACE",
  "support transition": "SUPPORT-TRANSITION",
  "support roof": "SUPPORT-INTERFACE",
  "support bottom": "SUPPORT-INTERFACE",

  // Adhesion / prime
  "skirt": "SKIRT",
  "skirt/brim": "SKIRT",
  "brim": "BRIM",
  "wipe tower": "WIPE-TOWER",
  "prime tower": "PRIME-TOWER",

  // Others
  "custom": "CUSTOM",
  "custom g-code": "CUSTOM",
  "travel": "TRAVEL",
};

function normalizeType(raw: string): string {
  const key = raw.trim().toLowerCase();
  return TYPE_ALIASES[key] || raw.trim();
}

// ---- Helpers ----

function emptyStats(): TypeStats {
  return { length: 0, extrusion: 0, time: 0, mass: 0 };
}

function addStats(a: TypeStats, b: TypeStats): TypeStats {
  return {
    length: a.length + b.length,
    extrusion: a.extrusion + b.extrusion,
    time: a.time + b.time,
    mass: a.mass + b.mass,
  };
}

function estimateMass(extrusionMm: number): number {
  const volumeMm3 = extrusionMm * FILAMENT_AREA;
  const volumeCm3 = volumeMm3 / 1000;
  return volumeCm3 * FILAMENT_DENSITY;
}

/** Parse "1h 2m 3s" / "5m 35s" / "39s" style duration to seconds */
function parseDuration(text: string): number {
  let total = 0;
  const h = text.match(/(\d+)\s*h/);
  const m = text.match(/(\d+)\s*m/);
  const s = text.match(/(\d+)\s*s/);
  if (h) total += parseInt(h[1]) * 3600;
  if (m) total += parseInt(m[1]) * 60;
  if (s) total += parseInt(s[1]);
  return total;
}

// ---- Parser ----

/**
 * Parse an OrcaSlicer-generated g-code file.
 * Returns structured layer/type/polyline data plus per-type stats.
 */
export async function parseGCode(filePath: string): Promise<ParsedGCode> {
  const stat = fs.statSync(filePath);
  const fileStream = fs.createReadStream(filePath);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity,
  });

  let currentZ = 0;
  let currentType = "unknown";
  let cx = 0,
    cy = 0,
    cz = 0;
  let ce = 0;
  let feedrate = 3000; // mm/min, default travel
  let relativeE = false; // M83 = relative extrusion, M82 = absolute
  let relativeXYZ = false; // G91 = relative positioning, G90 = absolute
  let currentLayerHeight = 0.2;
  let currentFanSpeed = 0;
  let currentTemperature = 0;

  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity;
  let maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity;

  let lineCount = 0;
  let moveCount = 0;
  let wipeMode = false;

  // OrcaSlicer's own estimates from g-code footer comments
  let orcaTimeSec = 0;
  let orcaMassG = 0;
  let orcaFilamentMm = 0;

  const layers: LayerData[] = [];
  let currentPaths: ToolpathPath[] = [];
  let currentPathType = "unknown";
  let currentPolyline: number[] = [];
  let currentPathLength = 0;
  let currentPathExtrusion = 0;
  let currentPathTime = 0;
  let currentPathMass = 0;
  let currentLayerStats: Record<string, TypeStats> = {};
  let currentLayerTime = 0;

  const flushPolyline = () => {
    if (currentPolyline.length >= 6) {
      currentPaths.push({
        type: currentPathType,
        points: currentPolyline,
        start: [currentPolyline[0], currentPolyline[1], currentPolyline[2]],
        end: [
          currentPolyline[currentPolyline.length - 3],
          currentPolyline[currentPolyline.length - 2],
          currentPolyline[currentPolyline.length - 1],
        ],
        length: currentPathLength,
        extrusion: currentPathExtrusion,
        time: currentPathTime,
        mass: currentPathMass,
        layerHeight: currentLayerHeight,
        layerTime: currentLayerTime,
        lineWidth: getTypeWidth(currentPathType),
        fanSpeed: currentFanSpeed,
        temperature: currentTemperature,
      });
      currentPolyline = [];
      currentPathLength = 0;
      currentPathExtrusion = 0;
      currentPathTime = 0;
      currentPathMass = 0;
    } else {
      currentPolyline = [];
      currentPathLength = 0;
      currentPathExtrusion = 0;
      currentPathTime = 0;
      currentPathMass = 0;
    }
  };

  const pushSegment = (
    type: string,
    x: number,
    y: number,
    z: number,
    length: number,
    extrusion: number,
    time: number,
    mass: number
  ) => {
    currentType = type;
    currentPathType = type;
    if (currentPolyline.length === 0) {
      currentPolyline.push(cx, cy, cz);
    }
    currentPolyline.push(x, y, z);
    currentPathLength += length;
    currentPathExtrusion += extrusion;
    currentPathTime += time;
    currentPathMass += mass;

    if (!currentLayerStats[type]) currentLayerStats[type] = emptyStats();
    const s = currentLayerStats[type];
    s.length += length;
    s.extrusion += extrusion;
    s.time += time;
    s.mass += mass;
    currentLayerTime += time;
  };

  const flushLayer = () => {
    flushPolyline();
    if (currentPaths.length > 0 || currentLayerTime > 0) {
      layers.push({
        z: currentZ,
        paths: currentPaths,
        stats: currentLayerStats,
        time: currentLayerTime,
      });
      currentPaths = [];
      currentLayerStats = {};
      currentLayerTime = 0;
    }
  };

  for await (const rawLine of rl) {
    lineCount++;
    const line = rawLine.trim();
    if (!line) continue;

    // ---- OrcaSlicer footer estimates ----
    const estTime = line.match(/^;\s*estimated printing time \(normal mode\)\s*=\s*(.+)$/i);
    if (estTime) {
      orcaTimeSec = parseDuration(estTime[1]);
      continue;
    }
    const estMass = line.match(/^;\s*total filament used \[g\]\s*=\s*([\d.]+)/i);
    if (estMass) {
      orcaMassG = parseFloat(estMass[1]);
      continue;
    }
    const estLen = line.match(/^;\s*filament used \[mm\]\s*=\s*([\d.]+)/i);
    if (estLen) {
      orcaFilamentMm = parseFloat(estLen[1]);
      continue;
    }

    // ---- TYPE comment ----
    const typeMatch = line.match(/^;TYPE:(.+)$/i);
    if (typeMatch) {
      flushPolyline();
      currentType = normalizeType(typeMatch[1]);
      currentPathType = currentType;
      wipeMode = false;
      continue;
    }

    // ---- Wipe markers ----
    if (/^;WIPE_START/i.test(line)) {
      flushPolyline();
      wipeMode = true;
      continue;
    }
    if (/^;WIPE_END/i.test(line)) {
      flushPolyline();
      wipeMode = false;
      continue;
    }

    // ---- Layer change ----
    if (
      line.startsWith(";LAYER_CHANGE") ||
      line.match(/^;Z:/i) ||
      line.match(/^;HEIGHT:/i) ||
      line.match(/^;LAYER:\d+/i)
    ) {
      flushLayer();
      const heightMatch = line.match(/HEIGHT:?\s*([\d.]+)/i);
      if (heightMatch) currentLayerHeight = parseFloat(heightMatch[1]);
      const zMatch = line.match(/Z:?\s*([\d.]+)/);
      if (zMatch) currentZ = parseFloat(zMatch[1]);
      continue;
    }

    const standaloneHeightMatch = line.match(/^;\s*HEIGHT:?\s*([\d.]+)/i);
    if (standaloneHeightMatch) {
      currentLayerHeight = parseFloat(standaloneHeightMatch[1]);
      continue;
    }

    // ---- Motion mode commands ----
    if (/^M83\b/i.test(line)) { relativeE = true; continue; }
    if (/^M82\b/i.test(line)) { relativeE = false; continue; }
    if (/^G91\b/i.test(line)) { relativeXYZ = true; continue; }
    if (/^G90\b/i.test(line)) { relativeXYZ = false; continue; }
    const g92 = line.match(/^G92\s+E(-?[\d.]+)/i);
    if (g92) { ce = parseFloat(g92[1]); continue; }

    const fanMatch = line.match(/^M106\b.*\bS(-?[\d.]+)/i);
    if (fanMatch) {
      flushPolyline();
      currentFanSpeed = (Math.max(0, Math.min(255, parseFloat(fanMatch[1]))) / 255) * 100;
      continue;
    }
    if (/^M107\b/i.test(line)) {
      flushPolyline();
      currentFanSpeed = 0;
      continue;
    }
    const tempMatch = line.match(/^M10[49]\b.*\bS(-?[\d.]+)/i) || line.match(/^M109\b.*\bS(-?[\d.]+)/i);
    if (tempMatch) {
      flushPolyline();
      currentTemperature = parseFloat(tempMatch[1]);
      continue;
    }

    // ---- Feedrate (can appear on any G-line) ----
    const fm = line.match(/F(-?[\d.]+)/i);
    if (fm) feedrate = Math.max(1, parseFloat(fm[1]));

    // ---- Skip non-movement lines ----
    if (!/^G[01]\s/i.test(line)) continue;

    // ---- Parse G0/G1 coordinates (handle relative/absolute modes) ----
    let nx = cx,
      ny = cy,
      nz = cz;
    let eDelta = 0;
    let hasMove = false;

    const xm = line.match(/X(-?[\d.]+)/i);
    if (xm) {
      const v = parseFloat(xm[1]);
      nx = relativeXYZ ? cx + v : v;
      hasMove = true;
    }
    const ym = line.match(/Y(-?[\d.]+)/i);
    if (ym) {
      const v = parseFloat(ym[1]);
      ny = relativeXYZ ? cy + v : v;
      hasMove = true;
    }
    const zm = line.match(/Z(-?[\d.]+)/i);
    if (zm) {
      const v = parseFloat(zm[1]);
      nz = relativeXYZ ? cz + v : v;
      hasMove = true;
    }
    const em = line.match(/E(-?[\d.]+)/i);
    if (em) {
      const v = parseFloat(em[1]);
      if (relativeE) {
        eDelta = v;
      } else {
        eDelta = v - ce;
        ce = v;
      }
    }

    if (!hasMove) continue;

    moveCount++;

    const dx = nx - cx;
    const dy = ny - cy;
    const dz = nz - cz;
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (distance < 0.0001) continue;
    const isTravel = Math.abs(eDelta) < 0.0001;
    const isRetraction = eDelta < -0.001 && distance < 1.0;
    const isWipe = wipeMode || (eDelta < -0.001 && distance >= 1.0);

    let segType = currentType;
    if (isRetraction) {
      segType = "RETRACT";
    } else if (isWipe) {
      segType = "WIPE";
    } else if (isTravel) {
      segType = "TRAVEL";
    }

    // If type changed, flush current polyline so segments don't share colors/widths
    if (segType !== currentType && currentPolyline.length > 0) {
      flushPolyline();
    }

    // If Z changed within layer (z-hop), flush to avoid vertical streaks
    if (Math.abs(nz - cz) > 0.001 && currentPolyline.length > 0) {
      flushPolyline();
    }

    const time = distance / feedrate * 60; // seconds
    const mass = eDelta > 0 ? estimateMass(eDelta) : 0;

    pushSegment(segType, nx, ny, nz, distance, Math.max(0, eDelta), time, mass);

    // Update bounds
    if (nx < minX) minX = nx;
    if (nx > maxX) maxX = nx;
    if (ny < minY) minY = ny;
    if (ny > maxY) maxY = ny;
    if (nz < minZ) minZ = nz;
    if (nz > maxZ) maxZ = nz;

    cx = nx;
    cy = ny;
    cz = nz;
  }

  flushLayer();
  fileStream.destroy();

  // Aggregate global stats and collect all types
  const allTypes = new Set<string>();
  const globalStats: Record<string, TypeStats> = {};
  let totalTime = 0;
  let totalExtrusion = 0;
  let totalMass = 0;

  for (const layer of layers) {
    for (const [type, stats] of Object.entries(layer.stats)) {
      allTypes.add(type);
      globalStats[type] = addStats(globalStats[type] || emptyStats(), stats);
      totalTime += stats.time;
      totalExtrusion += stats.extrusion;
      totalMass += stats.mass;
    }
  }

  // Sort layers by Z
  layers.sort((a, b) => a.z - b.z);

  for (let i = 0; i < layers.length; i += 1) {
    const layer = layers[i];
    const nextLayer = layers[i + 1];
    const prevLayer = layers[i - 1];
    const resolvedLayerHeight =
      layer.paths[0]?.layerHeight ||
      (nextLayer ? Math.max(0, nextLayer.z - layer.z) : prevLayer ? Math.max(0, layer.z - prevLayer.z) : 0.2) ||
      0.2;
    layer.paths.forEach((path) => {
      path.layerTime = layer.time;
      path.layerHeight = path.layerHeight || resolvedLayerHeight;
      path.lineWidth = path.lineWidth || getTypeWidth(path.type);
    });
  }

  // Prefer OrcaSlicer's own footer estimates for totals (more accurate)
  const finalTime = orcaTimeSec > 0 ? orcaTimeSec : totalTime;
  const finalMass = orcaMassG > 0 ? orcaMassG : totalMass;
  const finalExtrusion = orcaFilamentMm > 0 ? orcaFilamentMm : totalExtrusion;

  console.log(
    `[gcode-parser] 文件 ${(stat.size / 1024 / 1024).toFixed(1)}MB, ` +
      `${lineCount} 行, ${moveCount} 条移动指令, ` +
      `${layers.length} 层, 类型: [${[...allTypes].join(", ")}], ` +
      `官方估算: ${finalTime}s / ${finalMass}g / ${finalExtrusion}mm`
  );

  return {
    layers,
    totalLayers: layers.length,
    boundingBox: {
      min: [isFinite(minX) ? minX : 0, isFinite(minY) ? minY : 0, isFinite(minZ) ? minZ : 0],
      max: [isFinite(maxX) ? maxX : 0, isFinite(maxY) ? maxY : 0, isFinite(maxZ) ? maxZ : 0],
    },
    allTypes: [...allTypes],
    stats: globalStats,
    totalTime: finalTime,
    totalExtrusion: finalExtrusion,
    totalMass: finalMass,
  };
}
