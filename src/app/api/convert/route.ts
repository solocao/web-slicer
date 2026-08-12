import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";
import { spawn } from "child_process";
import { v4 as uuidv4 } from "uuid";

const ORCA_CLI = "/Applications/OrcaSlicer.app/Contents/MacOS/OrcaSlicer";
const ORCA_DATA = path.join(process.env.HOME!, "Library/Application Support/OrcaSlicer");

function runCli(args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const proc = spawn(ORCA_CLI, args, { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env } });
    let stdout = "";
    let stderr = "";
    proc.stdout.on("data", (d) => (stdout += d.toString()));
    proc.stderr.on("data", (d) => (stderr += d.toString()));
    proc.on("close", (code) => resolve({ code: code ?? -1, stdout, stderr }));
    proc.on("error", (err) => resolve({ code: -1, stdout: "", stderr: String(err) }));
  });
}

const SUPPORTED = new Set([".stl", ".obj", ".step", ".stp", ".3mf"]);

/**
 * Rewrite 3dmodel.model into a minimal form that the OrcaSlicer CLI can
 * re-slice reliably.
 *
 * OrcaSlicer's own --export-3mf writes a BambuStudio-namespaced file with
 * p:UUID attributes; re-slicing THAT file via CLI fails silently (exit 206).
 * A minimal model (no BambuStudio xmlns, no p:UUID, identity build items)
 * slices fine. This also keeps our frontend parser happy.
 */
async function cleanupModelXml(zip: any, mainXml: string): Promise<string> {
  // Collect objects and their components
  const objRe = /<object\s+id="(\d+)"[^>]*>([\s\S]*?)<\/object>/g;
  const objects: { id: number; comps: { path: string; subId: number }[] }[] = [];
  let om: RegExpExecArray | null;
  while ((om = objRe.exec(mainXml)) !== null) {
    const id = parseInt(om[1]);
    const comps: { path: string; subId: number }[] = [];
    const compRe = /<component\b([^>]*)\/>/g;
    let cm: RegExpExecArray | null;
    while ((cm = compRe.exec(om[2])) !== null) {
      const attrs = cm[1];
      const p = attrs.match(/p:path="([^"]+)"/)?.[1];
      const s = attrs.match(/objectid="(\d+)"/)?.[1];
      if (p && s) comps.push({ path: p.replace(/^\//, ""), subId: parseInt(s) });
    }
    if (comps.length > 0) objects.push({ id, comps });
  }

  const objXml = objects
    .map((o) => {
      const comps = o.comps
        .map(
          (c) =>
            `    <component p:path="/${c.path}" objectid="${c.subId}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>`
        )
        .join("\n");
      return `  <object id="${o.id}" type="model">\n   <components>\n${comps}\n   </components>\n  </object>`;
    })
    .join("\n");
  const items = objects
    .map((o) => `  <item objectid="${o.id}" transform="1 0 0 0 1 0 0 0 1 0 0 0" printable="1"/>`)
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">
 <resources>
${objXml}
 </resources>
 <build>
${items}
 </build>
</model>`;
}

/**
 * Convert any supported model format to a canonical 3MF via OrcaSlicer CLI.
 * Also supports exporting the mesh as STL (format=stl).
 */
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const format = (formData.get("format") as string) || "3mf";

    if (!file) return NextResponse.json({ error: "未上传文件" }, { status: 400 });

    const ext = path.extname(file.name).toLowerCase();
    if (!SUPPORTED.has(ext)) {
      return NextResponse.json(
        { error: `不支持的文件格式 ${ext || "(无扩展名)"}，支持: STL / OBJ / STEP / 3MF` },
        { status: 400 }
      );
    }

    const jobId = uuidv4();
    const workDir = path.join(os.tmpdir(), "3mf-convert", jobId);
    fs.mkdirSync(workDir, { recursive: true });
    const inputFile = path.join(workDir, `input${ext}`);
    const bytes = await file.arrayBuffer();
    fs.writeFileSync(inputFile, Buffer.from(bytes));

    try {
      if (format.toLowerCase() === "stl") {
        // Export STL(s)
        const outDir = path.join(workDir, "out");
        fs.mkdirSync(outDir, { recursive: true });
        const result = await runCli([
          "--datadir", ORCA_DATA,
          "--allow-newer-file",
          "--export-stls", outDir,
          inputFile,
        ]);
        const stl = fs.readdirSync(outDir).filter((f) => f.endsWith(".stl"))[0];
        if (!stl) {
          return NextResponse.json(
            { error: "STL 导出失败", details: `${result.stdout}\n${result.stderr}` },
            { status: 500 }
          );
        }
        const buf = fs.readFileSync(path.join(outDir, stl));
        return new NextResponse(buf, {
          headers: {
            "Content-Type": "model/stl",
            "Content-Disposition": `attachment; filename="${stl}"`,
          },
        });
      }

      // Convert to 3MF
      const out3mf = path.join(workDir, "out.3mf");
      const result = await runCli([
        "--datadir", ORCA_DATA,
        "--allow-newer-file",
        "--export-3mf", out3mf,
        inputFile,
      ]);

      if (!fs.existsSync(out3mf)) {
        return NextResponse.json(
          { error: "3MF 转换失败", details: `${result.stdout}\n${result.stderr}` },
          { status: 500 }
        );
      }
      // Clean up the exported 3MF so it can be re-sliced by the CLI
      const JSZip = (await import("jszip")).default;
      const zip = await JSZip.loadAsync(fs.readFileSync(out3mf));
      const modelFile = zip.file("3D/3dmodel.model");
      if (modelFile) {
        const mainXml = await modelFile.async("string");
        zip.file("3D/3dmodel.model", await cleanupModelXml(zip, mainXml));
      }
      // Remove stale relationship file (external refs are still valid, keep rels if referenced)
      const buf = await zip.generateAsync({
        type: "nodebuffer",
        compression: "DEFLATE",
        compressionOptions: { level: 9 },
      });
      fs.writeFileSync(out3mf, buf);

      const baseName = file.name.replace(/\.[^.]+$/, "") || "model";
      return new NextResponse(new Uint8Array(buf), {
        headers: {
          "Content-Type": "application/vnd.ms-package.3dmanufacturing-3dmodel+xml",
          "Content-Disposition": `attachment; filename="${encodeURIComponent(baseName)}.3mf"`,
        },
      });
    } finally {
      try {
        fs.rmSync(workDir, { recursive: true, force: true });
      } catch {
        /* ignore */
      }
    }
  } catch (err) {
    console.error("[convert] 异常:", err);
    return NextResponse.json({ error: "转换失败" }, { status: 500 });
  }
}
