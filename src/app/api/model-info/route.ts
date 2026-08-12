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

/**
 * Model pre-flight check: parse `--info` output.
 * Returns size, facet count, manifold status, volume.
 */
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    if (!file) return NextResponse.json({ error: "未上传文件" }, { status: 400 });

    const jobId = uuidv4();
    const workDir = path.join(os.tmpdir(), "3mf-info", jobId);
    fs.mkdirSync(workDir, { recursive: true });
    const inputFile = path.join(workDir, `input${path.extname(file.name).toLowerCase() || ".3mf"}`);
    const bytes = await file.arrayBuffer();
    fs.writeFileSync(inputFile, Buffer.from(bytes));

    try {
      const result = await runCli(["--datadir", ORCA_DATA, "--info", inputFile]);
      const out = result.stdout;
      const parse = (key: string): number | null => {
        const m = out.match(new RegExp(`${key}\\s*=\\s*(-?[\\d.]+)`));
        return m ? parseFloat(m[1]) : null;
      };
      const size = {
        x: parse("size_x"),
        y: parse("size_y"),
        z: parse("size_z"),
      };
      const manifold = out.match(/manifold\s*=\s*(yes|no)/i)?.[1]?.toLowerCase() === "yes";
      return NextResponse.json({
        success: true,
        name: file.name,
        sizeX: size.x,
        sizeY: size.y,
        sizeZ: size.z,
        facets: parse("number_of_facets"),
        manifold,
        volume: parse("volume"),
        parts: parse("number_of_parts"),
      });
    } finally {
      try {
        fs.rmSync(workDir, { recursive: true, force: true });
      } catch {
        /* ignore */
      }
    }
  } catch (err) {
    console.error("[model-info] 异常:", err);
    return NextResponse.json({ error: "模型信息解析失败" }, { status: 500 });
  }
}
