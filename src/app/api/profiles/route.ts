import { NextResponse } from "next/server";
import { loadProfiles } from "@/lib/profiles";

export const dynamic = "force-dynamic";

export async function GET() {
  const profiles = loadProfiles();
  return NextResponse.json(profiles);
}
