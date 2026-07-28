import { NextResponse } from "next/server";
import { listReleases } from "@/lib/github";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ releases: await listReleases() });
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "暂时无法获取版本信息" },
      { status: 500 }
    );
  }
}
