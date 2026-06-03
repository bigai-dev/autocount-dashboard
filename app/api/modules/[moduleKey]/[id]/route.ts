import { NextResponse } from "next/server";
import autocount, { friendly } from "@/lib/autocount";
import { MODULES } from "@/lib/modules";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ moduleKey: string; id: string }> }
) {
  const { moduleKey, id } = await params;
  const cfg = MODULES[moduleKey];
  if (!cfg) {
    return NextResponse.json({ error: `Unknown module: ${moduleKey}` }, { status: 404 });
  }
  try {
    const { data } = await autocount.get(cfg.basePath, { params: { [cfg.idParam]: id } });
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json({ error: friendly(e) }, { status: 500 });
  }
}
