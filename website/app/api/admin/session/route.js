import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/session";

export async function GET() {
  return NextResponse.json({ authenticated: await isAdmin(await cookies()) });
}
