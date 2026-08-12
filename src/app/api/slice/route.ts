import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";
import { spawn } from "child_process";
import { v4 as uuidv4 } from "uuid";
import { findProfileFile } from "@/lib/profiles";
import { parseGCode } from "@/lib/gcode-parser";
import type { ParsedGCode } from "@/lib/gcode-types";

// We need JSZip for patching 3MF configs
let JSZip: any = null;
async function ensureJSZip() {
  if (!JSZip) {
    JSZip = (await import("jszip")).default;
  }
}

const ORCA_CLI = "/Applications/OrcaSlicer.app/Contents/MacOS/OrcaSlicer";
const MAX_RETRIES = 5;
const SLICE_JOB_ROOT_DIR = "3mf-slice";
const SLICE_INPUT_FILE = "input.3mf";
const SLICE_OUTPUT_DIR = "output";
const SLICE_PROJECT_FILE = "project.3mf";
const SLICE_PROFILE_DIR = "__slice_runtime_profiles__";
const SLICE_MACHINE_PROFILE_FILE = "machine.json";
const SLICE_PROCESS_PROFILE_FILE = "process.json";
const SLICE_FILAMENT_PROFILE_FILE = "filament.json";

/**
 * Parse an OrcaSlicer range error like:
 *   retraction_distances_when_cut: 30 not in range [10.000000,18.000000]
 * Returns { param, value, min, max } or null.
 */
function parseRangeError(stderr: string): {
  param: string;
  value: number;
  min: number;
  max: number;
} | null {
  const pattern = /(\w+(?:_\w+)*):\s*(-?[\d.]+)\s*not in range\s*\[(-?[\d.]+)\s*,\s*(-?[\d.]+)\]/;
  const m = stderr.match(pattern);
  if (!m) return null;
  return {
    param: m[1],
    value: parseFloat(m[2]),
    min: parseFloat(m[3]),
    max: parseFloat(m[4]),
  };
}

/**
 * Clamp a value (or every element in an array) into [min, max].
 */
function clampConfigValue(
  raw: unknown,
  min: number,
  max: number
): unknown {
  if (Array.isArray(raw)) {
    return raw.map((v) =>
      clampConfigValue(v, min, max)
    );
  }
  if (typeof raw === "string") {
    const num = parseFloat(raw);
    if (isNaN(num)) return raw;
    const clamped = Math.max(min, Math.min(max, num));
    return String(clamped);
  }
  if (typeof raw === "number") {
    return Math.max(min, Math.min(max, raw));
  }
  return raw;
}

/** Check whether any element of a config value is out of [min, max] */
function isOutOfRange(raw: unknown, min: number, max: number): boolean {
  if (Array.isArray(raw)) return raw.some((v) => isOutOfRange(v, min, max));
  const num = typeof raw === "number" ? raw : parseFloat(String(raw));
  if (isNaN(num)) return false;
  return num < min || num > max;
}

type PatchResult = "patched" | "in-range" | "not-found" | "error";

/**
 * Patch one out-of-range parameter in an OrcaSlicer profile JSON (machine/process/filament).
 * If the param exists but is already in range, leaves it untouched.
 * If `forceWrite` is true and param is missing, writes the clamped error value
 * (overrides inherited parent profile values).
 */
function patchProfileConfig(
  filePath: string,
  param: string,
  min: number,
  max: number,
  errorValue: number,
  forceWrite = false
): PatchResult {
  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    const json = JSON.parse(raw);
    if (!(param in json)) {
      if (!forceWrite) return "not-found";
      json[param] = String(Math.max(min, Math.min(max, errorValue)));
      fs.writeFileSync(filePath, JSON.stringify(json, null, 4));
      console.log(`[patch-profile] ${path.basename(filePath)}: 写入 ${param}=${json[param]} (覆盖继承值)`);
      return "patched";
    }
    const old = json[param];
    if (!isOutOfRange(old, min, max)) return "in-range";
    json[param] = clampConfigValue(old, min, max);
    fs.writeFileSync(filePath, JSON.stringify(json, null, 4));
    console.log(
      `[patch-profile] ${path.basename(filePath)}: ${param}: ${JSON.stringify(old)} → ${JSON.stringify(json[param])}`
    );
    return "patched";
  } catch (e) {
    console.warn(`[patch-profile] 失败 ${path.basename(filePath)}:`, e);
    return "error";
  }
}

/**
 * Open a 3MF file, patch one out-of-range parameter in project_settings.config,
 * save back to the same path.
 * Only patches when the 3MF value is actually out of range.
 * On repeated failure for the same param, deletes it (let profile defaults take over).
 */
async function patch3MFConfig(
  filePath: string,
  param: string,
  min: number,
  max: number,
  attempt: number
): Promise<PatchResult> {
  await ensureJSZip();
  const data = fs.readFileSync(filePath);
  const zip = await JSZip.loadAsync(data);

  const configFile = zip.file("Metadata/project_settings.config");
  if (!configFile) {
    console.log("[patch] project_settings.config not found, skipping");
    return "not-found";
  }

  const rawText = await configFile.async("string");
  let config: Record<string, unknown>;
  try {
    config = JSON.parse(rawText);
  } catch {
    console.log("[patch] project_settings.config is not valid JSON, skipping");
    return "not-found";
  }

  const old = config[param];
  if (old === undefined) {
    console.log(`[patch] param "${param}" not in 3MF config`);
    return "not-found";
  }

  // If the 3MF value is already in range, it's not the culprit — don't touch it
  if (!isOutOfRange(old, min, max)) {
    console.log(`[patch] 3MF 中 ${param}=${JSON.stringify(old)} 已在范围内，跳过`);
    return "in-range";
  }

  // Delete the param outright if we've already tried clamping once
  if (attempt > 0) {
    delete config[param];
    console.log(`[patch] ${param} (attempt ${attempt + 1}): 删除参数 (原值: ${JSON.stringify(old)})`);
  } else {
    config[param] = clampConfigValue(old, min, max);
    console.log(
      `[patch] 3MF ${param}: ${JSON.stringify(old)} → ${JSON.stringify(config[param])}`
    );
  }

  zip.file("Metadata/project_settings.config", JSON.stringify(config, null, 4));

  const outBuf = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 9 },
  });

  fs.writeFileSync(filePath, outBuf);
  return "patched";
}

interface ProfilePaths {
  machine: string;
  process: string;
  filament: string;
}

function runSlice(
  inputFile: string,
  outputDir: string,
  profiles: ProfilePaths
): Promise<{
  success: boolean;
  gcodeFiles: string[];
  stdout: string;
  stderr: string;
  code: number;
}> {
  return new Promise((resolve, reject) => {
    const args = [
      "--datadir",
      path.join(process.env.HOME!, "Library/Application Support/OrcaSlicer"),
      "--allow-newer-file",
      "--load-settings",
      `${profiles.process};${profiles.machine}`,
      "--load-filaments",
      profiles.filament,
      "--slice",
      "0",
      "--outputdir",
      outputDir,
      inputFile,
    ];

    console.log(
      "[slice] profiles:",
      JSON.stringify({
        machine: path.basename(profiles.machine),
        process: path.basename(profiles.process),
        filament: path.basename(profiles.filament),
      })
    );

    const proc = spawn(ORCA_CLI, args, {
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env },
    });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (d) => {
      stdout += d.toString();
    });
    proc.stderr.on("data", (d) => {
      stderr += d.toString();
    });

    proc.on("close", (code) => {
      let gcodeFiles: string[] = [];
      try {
        gcodeFiles = fs
          .readdirSync(outputDir)
          .filter((f) => f.endsWith(".gcode"))
          .map((f) => path.join(outputDir, f));
      } catch {
        /* outputDir may not exist */
      }

      resolve({
        success: code === 0 && gcodeFiles.length > 0,
        gcodeFiles,
        stdout,
        stderr,
        code: code ?? -1,
      });
    });

    proc.on("error", (err) => reject(err));
  });
}

/** Support options passed from the client (OrcaSlicer process config keys) */
interface SupportOptions {
  enable: boolean;
  type: string;
  thresholdAngle: string;
  thresholdOverlap: string;
  onBuildPlateOnly: boolean;
}

/**
 * Write support settings into the copied process profile.
 * Values override both the profile defaults and the 3MF-embedded config.
 */
function applySupportSettings(processPath: string, s: SupportOptions): void {
  try {
    const json = JSON.parse(fs.readFileSync(processPath, "utf-8"));
    json.enable_support = s.enable ? "1" : "0";
    if (s.enable) {
      json.support_type = s.type;
      json.support_threshold_angle = s.thresholdAngle;
      if (s.thresholdOverlap) json.support_threshold_overlap = s.thresholdOverlap;
      json.support_on_build_plate_only = s.onBuildPlateOnly ? "1" : "0";
    }
    fs.writeFileSync(processPath, JSON.stringify(json, null, 4));
    console.log(
      `[slice] 支撑设置: enable=${json.enable_support}` +
        (s.enable
          ? `, type=${s.type}, angle=${s.thresholdAngle}°, overlap=${s.thresholdOverlap}, bedOnly=${json.support_on_build_plate_only}`
          : "")
    );
  } catch (e) {
    console.warn("[slice] 写入支撑设置失败:", e);
  }
}

/** Strength process settings (OrcaSlicer process config keys, all values pre-stringified) */
interface StrengthOptions {
  wallLoops: string;
  topShellLayers: string;
  topShellThickness: string;
  topShellDensity: string | null;
  topSurfacePattern: string;
  bottomShellLayers: string;
  bottomShellThickness: string;
  bottomShellDensity: string | null;
  bottomSurfacePattern: string;
  sparseInfillDensity: string;
  infillEveryLayers: string;
  sparseInfillPattern: string;
  internalSolidInfillPattern: string;
}

/**
 * Write strength process settings into the copied process profile.
 */
function applyStrengthSettings(processPath: string, s: StrengthOptions): void {
  try {
    const json = JSON.parse(fs.readFileSync(processPath, "utf-8"));
    json.wall_loops = s.wallLoops;
    json.top_shell_layers = s.topShellLayers;
    json.top_shell_thickness = s.topShellThickness;
    if (s.topShellDensity !== null) json.top_shell_density = s.topShellDensity;
    json.top_surface_pattern = s.topSurfacePattern;
    json.bottom_shell_layers = s.bottomShellLayers;
    json.bottom_shell_thickness = s.bottomShellThickness;
    if (s.bottomShellDensity !== null) json.bottom_shell_density = s.bottomShellDensity;
    json.bottom_surface_pattern = s.bottomSurfacePattern;
    json.sparse_infill_density = s.sparseInfillDensity;
    json.infill_every_layers = s.infillEveryLayers;
    json.sparse_infill_pattern = s.sparseInfillPattern;
    json.internal_solid_infill_pattern = s.internalSolidInfillPattern;
    fs.writeFileSync(processPath, JSON.stringify(json, null, 4));
    console.log(
      `[slice] 强度设置: walls=${s.wallLoops}, top=${s.topShellLayers}层/${s.topShellThickness}mm, bottom=${s.bottomShellLayers}层/${s.bottomShellThickness}mm, fill=${s.sparseInfillDensity}/${s.sparseInfillPattern}`
    );
  } catch (e) {
    console.warn("[slice] 写入强度设置失败:", e);
  }
}

/** Quality process settings (process + filament keys) */
interface QualityOptions {
  layerHeight: string;
  initialLayerHeight: string;
  lineWidth: string;
  outerWallLineWidth: string;
  innerWallLineWidth: string;
  topSurfaceLineWidth: string;
  infillLineWidth: string;
  printSpeed: string;
  outerWallSpeed: string;
  innerWallSpeed: string;
  topSurfaceSpeed: string;
  infillSpeed: string;
  travelSpeed: string;
  bedTemperature: string;
  nozzleTemperature: string;
}

/**
 * Write quality settings into the copied process profile (bed temp etc.)
 * and the copied filament profile (nozzle temp).
 */
function applyQualitySettings(
  processPath: string,
  filamentPath: string,
  q: QualityOptions
): void {
  try {
    const pj = JSON.parse(fs.readFileSync(processPath, "utf-8"));
    pj.layer_height = q.layerHeight;
    pj.initial_layer_print_height = q.initialLayerHeight;
    pj.line_width = q.lineWidth;
    pj.initial_layer_line_width = q.lineWidth;
    pj.outer_wall_line_width = q.outerWallLineWidth;
    pj.inner_wall_line_width = q.innerWallLineWidth;
    pj.top_surface_line_width = q.topSurfaceLineWidth;
    pj.sparse_infill_line_width = q.infillLineWidth;
    pj.internal_solid_infill_line_width = q.infillLineWidth;
    pj.support_line_width = q.infillLineWidth;
    pj.print_speed = q.printSpeed;
    pj.outer_wall_speed = q.outerWallSpeed;
    pj.inner_wall_speed = q.innerWallSpeed;
    pj.top_surface_speed = q.topSurfaceSpeed;
    pj.sparse_infill_speed = q.infillSpeed;
    pj.travel_speed = q.travelSpeed;
    // Temperatures: Creality start gcode uses these process keys via START_PRINT macro
    pj.nozzle_temperature_initial_layer = q.nozzleTemperature;
    pj.bed_temperature_initial_layer = q.bedTemperature;
    pj.bed_temperature_initial_layer_single = q.bedTemperature;
    fs.writeFileSync(processPath, JSON.stringify(pj, null, 4));

    // Nozzle temperature also written to the filament profile for compat
    const fj = JSON.parse(fs.readFileSync(filamentPath, "utf-8"));
    fj.initial_layer_print_temperature = [q.nozzleTemperature];
    fj.print_temperature = [q.nozzleTemperature];
    fs.writeFileSync(filamentPath, JSON.stringify(fj, null, 4));

    console.log(
      `[slice] 质量设置: layer=${q.layerHeight}mm, wall=${q.outerWallLineWidth}mm, ` +
        `speed=${q.printSpeed}mm/s, bed=${q.bedTemperature}C, nozzle=${q.nozzleTemperature}C`
    );
  } catch (e) {
    console.warn("[slice] 写入质量设置失败:", e);
  }
}

/**
 * Parse an external/inline 3MF mesh into { verts: number[][], tris: number[][] }.
 * Works with regex since the XML format is simple and stable.
 */
function parseMeshXml(xmlText: string): {
  verts: number[][];
  tris: number[][];
} {
  const verts: number[][] = [];
  const vRe = /<vertex\s+x="(-?[\d.eE+]+)"\s+y="(-?[\d.eE+]+)"\s+z="(-?[\d.eE+]+)"/g;
  let m: RegExpExecArray | null;
  while ((m = vRe.exec(xmlText)) !== null) {
    verts.push([parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3])]);
  }
  const tris: number[][] = [];
  const tRe = /<triangle\s+v1="(\d+)"\s+v2="(\d+)"\s+v3="(\d+)"/g;
  while ((m = tRe.exec(xmlText)) !== null) {
    tris.push([parseInt(m[1]), parseInt(m[2]), parseInt(m[3])]);
  }
  return { verts, tris };
}

/** Multiply a 3x4 column-major matrix by a point [x,y,z] */
function applyMatrix(m12: number[], p: number[]): number[] {
  return [
    m12[0] * p[0] + m12[3] * p[1] + m12[6] * p[2] + m12[9],
    m12[1] * p[0] + m12[4] * p[1] + m12[7] * p[2] + m12[10],
    m12[2] * p[0] + m12[5] * p[1] + m12[8] * p[2] + m12[11],
  ];
}

const IDENTITY12 = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];

/**
 * Bake user transforms into the mesh geometry and rebuild 3dmodel.model.
 *
 * Directly editing the <build> item transform makes OrcaSlicer CLI re-arrange
 * the object and fail with exit 206 ("run found error"). Baking the matrix
 * into the vertices and leaving the build item at the origin avoids that.
 */
async function bakeTransformsInto3mf(
  filePath: string,
  transforms: Record<string, { objId: number; matrix: number[] }[]>
): Promise<void> {
  const keys = Object.keys(transforms);
  if (keys.length === 0) return;

  await ensureJSZip();
  const data = fs.readFileSync(filePath);
  const zip = await JSZip.loadAsync(data);
  const modelFile = zip.file("3D/3dmodel.model");
  if (!modelFile) return;
  const mainXml = await modelFile.async("string");

  // Resolve each object's component -> external model path + sub object id + comp transform
  const objComponents = new Map<number, { path: string; subId: number; transform: number[] }[]>();
  const objRe = /<object\s+id="(\d+)"[^>]*>([\s\S]*?)<\/object>/g;
  let om: RegExpExecArray | null;
  while ((om = objRe.exec(mainXml)) !== null) {
    const objId = parseInt(om[1]);
    const comps: { path: string; subId: number; transform: number[] }[] = [];
    const compRe = /<component\b[^>]*p:path="([^"]+)"[^>]*objectid="(\d+)"[^>]*transform="([^"]*)"/g;
    let cm: RegExpExecArray | null;
    while ((cm = compRe.exec(om[2])) !== null) {
      comps.push({
        path: cm[1].replace(/^\//, ""),
        subId: parseInt(cm[2]),
        transform: cm[3].trim()
          ? cm[3].trim().split(/\s+/).map(Number)
          : IDENTITY12,
      });
    }
    // fallback: attrs in different order
    if (comps.length === 0) {
      const compRe2 = /<component\b([^>]*)\/>/g;
      while ((cm = compRe2.exec(om[2])) !== null) {
        const attrs = cm[1];
        const path = attrs.match(/p:path="([^"]+)"/)?.[1];
        const subId = attrs.match(/objectid="(\d+)"/)?.[1];
        const tf = attrs.match(/transform="([^"]+)"/)?.[1];
        if (path && subId)
          comps.push({
            path: path.replace(/^\//, ""),
            subId: parseInt(subId),
            transform: tf ? tf.trim().split(/\s+/).map(Number) : IDENTITY12,
          });
      }
    }
    objComponents.set(objId, comps);
  }

  // Cache parsed meshes per external path
  const meshCache = new Map<string, { verts: number[][]; tris: number[][] }>();

  // Build new objects: one per instance, geometry baked, at origin
  const newObjects: string[] = [];
  const newItems: string[] = [];
  let instIndex = 0;
  const plates = Object.keys(transforms).sort((a, b) => Number(a) - Number(b));
  for (const pkey of plates) {
    const instances = transforms[pkey] || [];
    for (const inst of instances) {
      const comps = objComponents.get(inst.objId) || [];
      const parts: { verts: number[][]; tris: number[][] }[] = [];
      for (const comp of comps) {
        let mesh = meshCache.get(comp.path);
        if (!mesh) {
          const f = zip.file(comp.path);
          if (!f) continue;
          mesh = parseMeshXml(await f.async("string"));
          meshCache.set(comp.path, mesh);
        }
        // Apply component transform then final instance matrix
        const verts = mesh.verts.map((v) => {
          const local = applyMatrix(comp.transform, v);
          return applyMatrix(inst.matrix, local);
        });
        parts.push({ verts, tris: mesh.tris });
      }
      if (parts.length === 0) continue;

      // Merge parts into one object
      let allVerts: number[][] = [];
      let allTris: number[][] = [];
      for (const part of parts) {
        const offset = allVerts.length;
        allVerts = allVerts.concat(part.verts);
        allTris = allTris.concat(part.tris.map((t) => [t[0] + offset, t[1] + offset, t[2] + offset]));
      }

      const objId = 10000 + instIndex;
      instIndex++;
      const vertsXml = allVerts
        .map((v) => `      <vertex x="${v[0].toFixed(4)}" y="${v[1].toFixed(4)}" z="${v[2].toFixed(4)}"/>`)
        .join("\n");
      const trisXml = allTris
        .map((t) => `      <triangle v1="${t[0]}" v2="${t[1]}" v3="${t[2]}"/>`)
        .join("\n");
      newObjects.push(
        `  <object id="${objId}" type="model">\n   <mesh>\n    <vertices>\n${vertsXml}\n    </vertices>\n    <triangles>\n${trisXml}\n    </triangles>\n   </mesh>\n  </object>`
      );
      newItems.push(`  <item objectid="${objId}" transform="1 0 0 0 1 0 0 0 1 0 0 0" printable="1"/>`);
    }
  }

  if (newItems.length === 0) return;

  const header = mainXml.match(/^[\s\S]*?<resources>/)![0];
  const newXml = `${header}
${newObjects.join("\n")}
 </resources>
 <build>
${newItems.join("\n")}
 </build>
</model>`;
  zip.file("3D/3dmodel.model", newXml);

  const outBuf = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 9 },
  });
  fs.writeFileSync(filePath, outBuf);
  console.log(`[slice] 已将 ${instIndex} 个实例烘焙进网格（几何变换）`);
}

/**
 * Export a project 3MF (with g-code embedded in Metadata/) from a sliced job.
 * The CLI's --export-3mf does NOT include g-code, so we inject it ourselves.
 */
async function exportProject3mf(
  workDir: string,
  inputFile: string,
  gcodeFiles: string[]
): Promise<string> {
  const out3mf = path.join(workDir, SLICE_PROJECT_FILE);
  const result = await new Promise<{ code: number; stdout: string; stderr: string }>((resolve) => {
    const proc = spawn(
      ORCA_CLI,
      [
        "--datadir",
        path.join(process.env.HOME!, "Library/Application Support/OrcaSlicer"),
        "--allow-newer-file",
        "--export-3mf",
        out3mf,
        inputFile,
      ],
      { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env } }
    );
    let stdout = "";
    let stderr = "";
    proc.stdout.on("data", (d) => (stdout += d.toString()));
    proc.stderr.on("data", (d) => (stderr += d.toString()));
    proc.on("close", (code) => resolve({ code: code ?? -1, stdout, stderr }));
    proc.on("error", (err) => resolve({ code: -1, stdout: "", stderr: String(err) }));
  });

  if (!fs.existsSync(out3mf) || result.code !== 0) {
    throw new Error(`--export-3mf failed: ${result.stdout} ${result.stderr}`);
  }

  // Inject g-code into the exported 3MF
  await ensureJSZip();
  const zip = await JSZip.loadAsync(fs.readFileSync(out3mf));
  gcodeFiles.forEach((p, i) => {
    const name = path.basename(p);
    zip.file(`Metadata/${name}`, fs.readFileSync(p));
  });

  // Register g-code content type
  const ctFile = zip.file("[Content_Types].xml");
  if (ctFile) {
    let ct = await ctFile.async("string");
    if (!ct.includes("text/x-gcode")) {
      ct = ct.replace(
        "</Types>",
        ` <Default Extension="gcode" ContentType="text/x-gcode"/>\n</Types>`
      );
      zip.file("[Content_Types].xml", ct);
    }
  }

  const outBuf = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 9 },
  });
  return outBuf.toString("base64");
}

/**
 * Slice with automatic retry: if OrcaSlicer reports a range error,
 * patch the offending value wherever it lives — the 3MF config or the
 * loaded machine/process/filament profile copies.
 */
async function sliceWithRetry(
  workDir: string,
  params: { machine: string; process: string; filament: string },
  support: SupportOptions,
  strength: StrengthOptions,
  quality: QualityOptions,
  transforms: Record<string, { objId: number; matrix: number[] }[]>
): Promise<{
  success: boolean;
  gcodeFiles: string[];
  stderr: string;
  patches: string[];
}> {
  const inputFile = path.join(workDir, SLICE_INPUT_FILE);
  const outputDir = path.join(workDir, SLICE_OUTPUT_DIR);
  fs.mkdirSync(outputDir, { recursive: true });

  // Locate original profiles
  const origMachine = findProfileFile("machine", params.machine);
  const origProcess = findProfileFile("process", params.process);
  const origFilament = findProfileFile("filament", params.filament);
  if (!origMachine || !origProcess || !origFilament) {
    return {
      success: false,
      gcodeFiles: [],
      stderr: `找不到配置：machine=${!!origMachine}, process=${!!origProcess}, filament=${!!origFilament}`,
      patches: [],
    };
  }

  // Copy profiles into workDir so we can patch them without touching system files
  // Use a narrowly named temp folder so Next/Turbopack does not treat this as a broad project file pattern.
  const profileDir = path.join(workDir, SLICE_PROFILE_DIR);
  fs.mkdirSync(profileDir, { recursive: true });
  const profiles: ProfilePaths = {
    machine: path.join(profileDir, SLICE_MACHINE_PROFILE_FILE),
    process: path.join(profileDir, SLICE_PROCESS_PROFILE_FILE),
    filament: path.join(profileDir, SLICE_FILAMENT_PROFILE_FILE),
  };
  fs.copyFileSync(origMachine, profiles.machine);
  fs.copyFileSync(origProcess, profiles.process);
  fs.copyFileSync(origFilament, profiles.filament);

  // Apply user-selected support settings to the process profile copy
  applySupportSettings(profiles.process, support);
  // Apply user-selected strength settings to the process profile copy
  applyStrengthSettings(profiles.process, strength);
  // Apply user-selected quality settings (process + filament copies)
  applyQualitySettings(profiles.process, profiles.filament, quality);
  // Bake model transforms into the 3MF mesh geometry
  await bakeTransformsInto3mf(inputFile, transforms);

  const patches: string[] = [];
  // Track per-param patch attempts (for delete-on-repeat strategy)
  const paramAttempts = new Map<string, number>();

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const result = await runSlice(inputFile, outputDir, profiles);

    if (result.success) {
      return { success: true, gcodeFiles: result.gcodeFiles, stderr: "", patches };
    }

    // Check for range error
    const rangeErr = parseRangeError(result.stderr);
    if (rangeErr && attempt < MAX_RETRIES) {
      console.log(
        `[slice] 参数越界，尝试修复 (第 ${attempt + 1} 次): ${rangeErr.param}=${rangeErr.value}, 允许范围 [${rangeErr.min}, ${rangeErr.max}]`
      );

      const paramAttempt = paramAttempts.get(rangeErr.param) || 0;
      paramAttempts.set(rangeErr.param, paramAttempt + 1);

      let anyPatched = false;

      // 1. Try patching the 3MF config (only if its value is out of range)
      const r3mf = await patch3MFConfig(
        inputFile,
        rangeErr.param,
        rangeErr.min,
        rangeErr.max,
        paramAttempt
      );
      if (r3mf === "patched") anyPatched = true;

      // 2. Patch each profile copy where the value is out of range
      for (const [kind, p] of Object.entries(profiles)) {
        const r = patchProfileConfig(
          p,
          rangeErr.param,
          rangeErr.min,
          rangeErr.max,
          rangeErr.value
        );
        if (r === "patched") {
          console.log(`[slice] 已修复 ${kind} profile 中的 ${rangeErr.param}`);
          anyPatched = true;
        }
      }

      // 3. Fallback: param not found anywhere — write clamped value into
      //    the machine profile to override inherited parent values
      if (!anyPatched && r3mf === "not-found") {
        const r = patchProfileConfig(
          profiles.machine,
          rangeErr.param,
          rangeErr.min,
          rangeErr.max,
          rangeErr.value,
          true // forceWrite
        );
        if (r === "patched") anyPatched = true;
      }

      if (anyPatched) {
        patches.push(rangeErr.param);
        // Clear output dir for retry
        try {
          fs.rmSync(outputDir, { recursive: true, force: true });
          fs.mkdirSync(outputDir, { recursive: true });
        } catch {
          /* ignore */
        }
        continue; // Retry
      }
    }

    // Not a range error, or max retries exhausted
    // Collect all error info for diagnostics
    const combinedStderr = [
      result.stderr,
      result.stdout ? `--- stdout ---\n${result.stdout}` : "",
      patches.length > 0 ? `--- 已修复参数: ${patches.join(", ")} ---` : "",
    ]
      .filter(Boolean)
      .join("\n");
    return {
      success: false,
      gcodeFiles: [],
      stderr: combinedStderr,
      patches,
    };
  }

  return { success: false, gcodeFiles: [], stderr: "超过最大重试次数", patches };
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const machine = (formData.get("machine") as string) || "";
    const process = (formData.get("process") as string) || "";
    const filament = (formData.get("filament") as string) || "";

    // Support settings (default: disabled)
    const support: SupportOptions = {
      enable: formData.get("support_enable") === "1",
      type: (formData.get("support_type") as string) || "normal(auto)",
      thresholdAngle: (formData.get("support_threshold_angle") as string) || "30",
      thresholdOverlap: (formData.get("support_threshold_overlap") as string) || "50%",
      onBuildPlateOnly: formData.get("support_on_build_plate_only") === "1",
    };

    // Strength process settings (all values passed as strings)
    const strength: StrengthOptions = {
      wallLoops: (formData.get("strength_wall_loops") as string) || "2",
      topShellLayers: (formData.get("strength_top_shell_layers") as string) || "5",
      topShellThickness: (formData.get("strength_top_shell_thickness") as string) || "1",
      topShellDensity: (formData.get("strength_top_shell_density") as string) || null,
      topSurfacePattern:
        (formData.get("strength_top_surface_pattern") as string) || "monotonicline",
      bottomShellLayers: (formData.get("strength_bottom_shell_layers") as string) || "3",
      bottomShellThickness: (formData.get("strength_bottom_shell_thickness") as string) || "0",
      bottomShellDensity: (formData.get("strength_bottom_shell_density") as string) || null,
      bottomSurfacePattern:
        (formData.get("strength_bottom_surface_pattern") as string) || "monotonic",
      sparseInfillDensity:
        (formData.get("strength_sparse_infill_density") as string) || "15%",
      infillEveryLayers: (formData.get("strength_infill_every_layers") as string) || "1",
      sparseInfillPattern:
        (formData.get("strength_sparse_infill_pattern") as string) || "grid",
      internalSolidInfillPattern:
        (formData.get("strength_internal_solid_infill_pattern") as string) || "monotonic",
    };

    // Quality settings
    const quality: QualityOptions = {
      layerHeight: (formData.get("quality_layer_height") as string) || "0.2",
      initialLayerHeight: (formData.get("quality_initial_layer_height") as string) || "0.2",
      lineWidth: (formData.get("quality_line_width") as string) || "0.42",
      outerWallLineWidth: (formData.get("quality_outer_wall_line_width") as string) || "0.42",
      innerWallLineWidth: (formData.get("quality_inner_wall_line_width") as string) || "0.42",
      topSurfaceLineWidth: (formData.get("quality_top_surface_line_width") as string) || "0.42",
      infillLineWidth: (formData.get("quality_infill_line_width") as string) || "0.42",
      printSpeed: (formData.get("quality_print_speed") as string) || "200",
      outerWallSpeed: (formData.get("quality_outer_wall_speed") as string) || "150",
      innerWallSpeed: (formData.get("quality_inner_wall_speed") as string) || "200",
      topSurfaceSpeed: (formData.get("quality_top_surface_speed") as string) || "150",
      infillSpeed: (formData.get("quality_infill_speed") as string) || "200",
      travelSpeed: (formData.get("quality_travel_speed") as string) || "350",
      bedTemperature: (formData.get("quality_bed_temperature") as string) || "55",
      nozzleTemperature: (formData.get("quality_nozzle_temperature") as string) || "220",
    };

    // Model layout transforms (plate index -> instances with final 3MF matrices)
    let transforms: Record<string, { objId: number; matrix: number[] }[]> = {};
    const transformsRaw = (formData.get("transforms") as string) || "";
    if (transformsRaw) {
      try {
        transforms = JSON.parse(transformsRaw);
      } catch {
        transforms = {};
      }
    }

    if (!file) {
      return NextResponse.json({ error: "未上传文件" }, { status: 400 });
    }
    if (!machine || !process || !filament) {
      return NextResponse.json(
        { error: "请选择机型、工艺和耗材" },
        { status: 400 }
      );
    }

    const jobId = uuidv4();
    const workDir = path.join(os.tmpdir(), SLICE_JOB_ROOT_DIR, jobId);
    fs.mkdirSync(workDir, { recursive: true });

    try {
      const bytes = await file.arrayBuffer();
      const inputFile = path.join(workDir, SLICE_INPUT_FILE);
      fs.writeFileSync(inputFile, Buffer.from(bytes));

      console.log(`[slice] 开始: ${file.name} -> ${jobId}`);

      const result = await sliceWithRetry(
        workDir,
        { machine, process, filament },
        support,
        strength,
        quality,
        transforms
      );

      if (result.patches.length > 0) {
        console.log(`[slice] 自动修复了 ${result.patches.length} 个参数: ${result.patches.join(", ")}`);
      }

      if (result.success && result.gcodeFiles.length > 0) {
        const gcodePath = result.gcodeFiles[0];
        const gcodeName = path.basename(gcodePath);
        const stat = fs.statSync(gcodePath);

        console.log(
          `[slice] 完成: ${gcodeName} (${(stat.size / 1024).toFixed(1)} KB)`
        );

        // Read g-code and encode as base64 for client download
        const gcodeBuffer = fs.readFileSync(gcodePath);
        const gcodeBase64 = gcodeBuffer.toString("base64");

        // All g-code files (multi-plate)
        const gcodeList = result.gcodeFiles.map((p) => ({
          name: path.basename(p),
          size: fs.statSync(p).size,
          base64: fs.readFileSync(p).toString("base64"),
        }));

        // Parse g-code for 3D preview
        let preview: ParsedGCode | null = null;
        try {
          preview = await parseGCode(gcodePath);
          console.log(
            `[slice] 预览数据: ${preview.totalLayers} 层, ${preview.allTypes.join(", ")}`
          );
        } catch (parseErr) {
          console.warn("[slice] G-code 解析失败（不影响下载）:", parseErr);
        }

        // Export project 3MF with embedded g-code
        let project3mfBase64: string | null = null;
        try {
          project3mfBase64 = await exportProject3mf(workDir, inputFile, result.gcodeFiles);
        } catch (exportErr) {
          console.warn("[slice] 3MF 工程导出失败（不影响下载）:", exportErr);
        }

        // Cleanup temp files
        try {
          fs.rmSync(workDir, { recursive: true, force: true });
        } catch {
          /* ignore */
        }

        return NextResponse.json({
          success: true,
          gcodeBase64,
          fileName: gcodeName,
          fileSize: stat.size,
          gcodeList,
          project3mfBase64,
          preview,
        });
      } else {
        const fullError = result.stderr;
        console.error(
          `[slice] 失败`,
          fullError.slice(0, 1000)
        );
        try {
          fs.rmSync(workDir, { recursive: true, force: true });
        } catch {
          /* ignore */
        }

        let details = fullError;
        if (result.patches.length > 0) {
          details = `(已自动修复 ${result.patches.join(", ")}，仍失败)\n\n${fullError}`;
        }

        return NextResponse.json(
          {
            error: "切片失败",
            details,
          },
          { status: 500 }
        );
      }
    } catch (err) {
      console.error("[slice] 异常:", err);
      try {
        fs.rmSync(workDir, { recursive: true, force: true });
      } catch {
        /* ignore */
      }
      throw err;
    }
  } catch (err) {
    console.error("[slice] 请求错误:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "未知错误" },
      { status: 500 }
    );
  }
}
