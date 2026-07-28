import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createRelease, uploadAsset } from "@/lib/github";
import { isAdmin } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(request) {
  if (!(await isAdmin(await cookies()))) {
    return NextResponse.json({ error: "请先登录管理后台" }, { status: 401 });
  }
  try {
    const form = await request.formData();
    const version = String(form.get("version") || "").trim();
    const title = String(form.get("title") || "").trim();
    const notes = String(form.get("notes") || "").trim();
    const prerelease = form.get("prerelease") === "true";
    const file = form.get("file");
    if (!/^v?\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version)) {
      return NextResponse.json({ error: "版本号格式应类似 v1.2.0" }, { status: 400 });
    }
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "请选择插件安装文件" }, { status: 400 });
    }
    const release = await createRelease({ version, title, notes, prerelease });
    await uploadAsset(release.upload_url, file);
    return NextResponse.json({ ok: true, version });
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "发布失败，请稍后再试" },
      { status: 500 }
    );
  }
}
