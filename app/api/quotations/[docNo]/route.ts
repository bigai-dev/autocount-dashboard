import { NextResponse } from "next/server";
import autocount, { friendly } from "@/lib/autocount";

export async function GET(_req: Request, { params }: { params: Promise<{ docNo: string }> }) {
  const { docNo } = await params;
  try {
    const { data } = await autocount.get("/quotation", { params: { docNo } });
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json({ error: friendly(e) }, { status: 500 });
  }
}
