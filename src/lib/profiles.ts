import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import type { MachineProfile, NamedProfile, ProfilesData } from "./types";

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const ORCA_SYSTEM =
  process.env.HOME + "/Library/Application Support/OrcaSlicer/system";
const ORCA_DEMO_PROFILES = path.resolve(
  MODULE_DIR,
  "../../demo/OrcaSlicer-main/resources/profiles"
);

// Cached profiles data
let _cache: ProfilesData | null = null;

function readJsonSafe(filePath: string): Record<string, unknown> | null {
  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function scanDir(dir: string): string[] {
  try {
    return fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.join(dir, f));
  } catch {
    return [];
  }
}

/** List all vendor directories under system/ that have a machine/ subfolder */
function getVendorDirs(): string[] {
  const dir = path.join(ORCA_SYSTEM, "Creality");
  if (fs.existsSync(path.join(dir, "machine"))) return [dir];
  return [];

  // --- Other vendors (commented out for now) ---
  // try {
  //   return fs
  //     .readdirSync(ORCA_SYSTEM, { withFileTypes: true })
  //     .filter(
  //       (d) =>
  //         d.isDirectory() &&
  //         fs.existsSync(path.join(ORCA_SYSTEM, d.name, "machine"))
  //     )
  //     .map((d) => path.join(ORCA_SYSTEM, d.name));
  // } catch {
  //   return [];
  // }
}

/** Find a profile file by name across all vendor directories */
export function findProfileFile(
  subDir: "machine" | "process" | "filament",
  name: string
): string | null {
  for (const vendorDir of getVendorDirs()) {
    const dir = path.join(vendorDir, subDir);
    const result = findInDir(dir, name);
    if (result) return result;
  }
  return null;
}

function findInDir(dir: string, name: string): string | null {
  try {
    const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
    for (const f of files) {
      const fp = path.join(dir, f);
      const d = readJsonSafe(fp);
      if (d && d.name === name) return fp;
    }
  } catch {
    /* ignore */
  }
  return null;
}

type MachineDescriptor = {
  name: string;
  printer_model: string;
  bed_model: string;
  bed_texture: string;
};

type VendorRoot = {
  dir: string;
  source: "system" | "demo";
};

function getCrealityRoots(): VendorRoot[] {
  const roots: VendorRoot[] = [];
  const systemDir = path.join(ORCA_SYSTEM, "Creality");
  if (fs.existsSync(path.join(systemDir, "machine"))) {
    roots.push({ dir: systemDir, source: "system" });
  }

  const demoDir = path.join(ORCA_DEMO_PROFILES, "Creality");
  if (fs.existsSync(path.join(demoDir, "machine"))) {
    roots.push({ dir: demoDir, source: "demo" });
  }

  return roots;
}

function scanMachineDescriptors(dir: string): MachineDescriptor[] {
  const machineDir = path.join(dir, "machine");
  return scanDir(machineDir)
    .map((fp) => readJsonSafe(fp))
    .filter((d): d is Record<string, unknown> => Boolean(d))
    .filter((d) => d.type === "machine" || d.type === "machine_model")
    .map((d) => ({
      name: String(d.name || ""),
      printer_model: String(d.printer_model || d.name || ""),
      bed_model: String(d.bed_model || ""),
      bed_texture: String(d.bed_texture || ""),
    }))
    .filter((d) => d.name);
}

function resolveBedDescriptor(machineName: string): MachineDescriptor | null {
  let exactMachine: MachineDescriptor | null = null;

  for (const root of getCrealityRoots()) {
    const descriptors = scanMachineDescriptors(root.dir);
    exactMachine =
      descriptors.find((d) => d.name === machineName && (d.bed_model || d.bed_texture)) ||
      descriptors.find((d) => d.name === machineName) ||
      exactMachine;

    if (exactMachine?.bed_model || exactMachine?.bed_texture) {
      return exactMachine;
    }

    const printerModel = exactMachine?.printer_model || machineName;
    const modelDescriptor =
      descriptors.find((d) => d.name === printerModel && (d.bed_model || d.bed_texture)) ||
      descriptors.find((d) => d.printer_model === printerModel && (d.bed_model || d.bed_texture));
    if (modelDescriptor) return modelDescriptor;
  }

  return exactMachine;
}

function resolveAssetPath(fileName: string): string | null {
  if (!fileName) return null;
  for (const root of getCrealityRoots()) {
    const candidate = path.join(root.dir, fileName);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

export function resolveMachineBedAssets(machineName: string): {
  modelPath: string | null;
  texturePath: string | null;
} {
  const descriptor = resolveBedDescriptor(machineName);
  return {
    modelPath: resolveAssetPath(descriptor?.bed_model || ""),
    texturePath: resolveAssetPath(descriptor?.bed_texture || ""),
  };
}

export function loadProfiles(): ProfilesData {
  if (_cache) return _cache;

  const vendors = getVendorDirs();

  // Aggregate across all vendors
  const allMachines: MachineProfile[] = [];
  const allProcesses: NamedProfile[] = [];
  const allFilaments: NamedProfile[] = [];

  for (const vendorDir of vendors) {
    // Machines
    const machineFiles = scanDir(path.join(vendorDir, "machine"));
    for (const fp of machineFiles) {
      const d = readJsonSafe(fp);
      if (!d || d.type !== "machine") continue;

      // Parse printable_area polygon -> width/depth.
      // OrcaSlicer stores it as either a string "0x0,260x0,260x260,0x260"
      // or an array ["0x0","260x0","260x260","0x260"].
      const areaField = d.printable_area;
      const areaRaw = Array.isArray(areaField)
        ? areaField.join(",")
        : String(areaField || "");
      let bedW = 256,
        bedD = 256;
      if (areaRaw) {
        const pts = areaRaw.split(",").map((p) => {
          const [x, y] = p.split("x").map(parseFloat);
          return { x: x || 0, y: y || 0 };
        });
        const xs = pts.map((p) => p.x);
        const ys = pts.map((p) => p.y);
        const w = Math.max(...xs) - Math.min(...xs);
        const dd = Math.max(...ys) - Math.min(...ys);
        if (w > 0 && dd > 0) {
          bedW = w;
          bedD = dd;
        }
      }

      allMachines.push({
        name: (d.name as string) || path.basename(fp, ".json"),
        printer_model: (d.printer_model as string) || "",
        nozzle_diameter: Array.isArray(d.nozzle_diameter)
          ? (d.nozzle_diameter as string[])
          : [],
        printable_area: areaRaw,
        bed_width: bedW,
        bed_depth: bedD,
        printable_height: parseFloat(String(d.printable_height)) || 250,
        default_print_profile: (d.default_print_profile as string) || "",
        default_filament_profile: Array.isArray(d.default_filament_profile)
          ? (d.default_filament_profile as string[])
          : [],
      });
    }

    // Processes
    const processFiles = scanDir(path.join(vendorDir, "process"));
    for (const fp of processFiles) {
      const d = readJsonSafe(fp);
      if (!d || d.type !== "process") continue;
      allProcesses.push({
        name: (d.name as string) || path.basename(fp, ".json"),
        compatible_printers: Array.isArray(d.compatible_printers)
          ? (d.compatible_printers as string[])
          : [],
      });
    }

    // Filaments
    const filamentFiles = scanDir(path.join(vendorDir, "filament"));
    for (const fp of filamentFiles) {
      const d = readJsonSafe(fp);
      if (!d || d.type !== "filament") continue;
      allFilaments.push({
        name: (d.name as string) || path.basename(fp, ".json"),
        compatible_printers: Array.isArray(d.compatible_printers)
          ? (d.compatible_printers as string[])
          : [],
      });
    }
  }

  // Deduplicate machines
  const seenMachines = new Set<string>();
  const machines: MachineProfile[] = [];
  for (const m of allMachines) {
    if (!seenMachines.has(m.name)) {
      seenMachines.add(m.name);
      machines.push(m);
    }
  }

  // Deduplicate processes
  const seenProcesses = new Set<string>();
  const processes: NamedProfile[] = [];
  for (const p of allProcesses) {
    if (!seenProcesses.has(p.name)) {
      seenProcesses.add(p.name);
      processes.push(p);
    }
  }

  // Deduplicate filaments
  const seenFilaments = new Set<string>();
  const filaments: NamedProfile[] = [];
  for (const f of allFilaments) {
    if (!seenFilaments.has(f.name)) {
      seenFilaments.add(f.name);
      filaments.push(f);
    }
  }

  _cache = { machines, processes, filaments };
  return _cache;
}

/**
 * Invalidate cache (call after downloading new profiles)
 */
export function invalidateCache(): void {
  _cache = null;
}
