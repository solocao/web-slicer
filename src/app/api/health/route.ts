import { NextResponse } from "next/server";
import fs from "fs";

const ORCA_CLI = "/Applications/OrcaSlicer.app/Contents/MacOS/OrcaSlicer";
const ORCA_DATA = process.env.HOME + "/Library/Application Support/OrcaSlicer";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    slicer: "OrcaSlicer",
    version: "2.4.0",
    orcaCli: fs.existsSync(ORCA_CLI),
    orcaData: fs.existsSync(ORCA_DATA),
  });
}
