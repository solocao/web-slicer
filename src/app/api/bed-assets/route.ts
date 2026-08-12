import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { resolveMachineBedAssets } from "@/lib/profiles";

export const dynamic = "force-dynamic";

function getContentType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".svg") return "image/svg+xml";
  if (ext === ".png") return "image/png";
  if (ext === ".stl") return "model/stl";
  return "application/octet-stream";
}

export async function GET(request: NextRequest) {
  const machine = request.nextUrl.searchParams.get("machine");
  const kind = request.nextUrl.searchParams.get("kind");

  if (!machine || (kind !== "model" && kind !== "texture")) {
    return NextResponse.json({ error: "missing machine or kind" }, { status: 400 });
  }

  const assets = resolveMachineBedAssets(machine);
  const filePath = kind === "model" ? assets.modelPath : assets.texturePath;

  if (!filePath || !fs.existsSync(filePath)) {
    return NextResponse.json({ error: "asset not found" }, { status: 404 });
  }

  const buffer = fs.readFileSync(filePath);
  return new NextResponse(buffer, {
    headers: {
      "Content-Type": getContentType(filePath),
      "Cache-Control": "public, max-age=3600",
    },
  });
}
