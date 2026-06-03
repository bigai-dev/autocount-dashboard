"use server";

import { revalidatePath } from "next/cache";
import autocount, { friendly } from "@/lib/autocount";
import { setFlash } from "@/lib/flash";
import { ok, fail, type ActionResult } from "@/lib/action-result";

function parseLines(form: FormData, defaultAccNo: string) {
  const descs = form.getAll("line_desc") as string[];
  const qtys = form.getAll("line_qty") as string[];
  const prices = form.getAll("line_price") as string[];
  const accNos = form.getAll("line_accNo") as string[];
  const out = [] as Array<{ accNo: string; description: string; qty: number; unitPrice: number }>;
  for (let i = 0; i < descs.length; i++) {
    if (!descs[i] && !qtys[i] && !prices[i]) continue;
    out.push({
      accNo: accNos[i] || defaultAccNo || "500-0000",
      description: descs[i] || "",
      qty: Number(qtys[i] || 1),
      unitPrice: Number(prices[i] || 0),
    });
  }
  return out;
}

function buildQuotationModel(form: FormData) {
  const defaultAccNo = (form.get("defaultAccNo") as string) || "500-0000";
  return {
    master: {
      docDate: form.get("docDate") as string,
      debtorCode: form.get("debtorCode") as string,
      debtorName: (form.get("debtorName") as string) || (form.get("debtorCode") as string),
      creditTerm: (form.get("creditTerm") as string) || "C.O.D.",
      salesLocation: (form.get("salesLocation") as string) || "MAIN",
      validity: (form.get("validity") as string) || "30 DAYS",
      description: (form.get("description") as string) || "",
      remark1: (form.get("remark1") as string) || "",
    },
    details: parseLines(form, defaultAccNo),
  };
}

export async function createQuotation(form: FormData): Promise<ActionResult> {
  try {
    await autocount.post("/quotation", buildQuotationModel(form));
    await setFlash("success", "Quotation created");
    revalidatePath("/quotations");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Create failed: ${msg}`);
    revalidatePath("/quotations");
    return fail(msg);
  }
}

export async function updateQuotation(docNo: string, form: FormData): Promise<ActionResult> {
  try {
    await autocount.put("/quotation", buildQuotationModel(form), { params: { docNo } });
    await setFlash("success", `Quotation ${docNo} updated`);
    revalidatePath("/quotations");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Update failed: ${msg}`);
    revalidatePath("/quotations");
    return fail(msg);
  }
}

export async function deleteQuotation(docNo: string): Promise<ActionResult> {
  try {
    await autocount.delete("/quotation", { params: { docNo } });
    await setFlash("success", `Quotation ${docNo} deleted`);
    revalidatePath("/quotations");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Delete failed: ${msg}`);
    revalidatePath("/quotations");
    return fail(msg);
  }
}

export async function voidQuotation(docNo: string): Promise<ActionResult> {
  try {
    await autocount.post("/quotation/void", null, { params: { docNo } });
    await setFlash("success", `Quotation ${docNo} voided`);
    revalidatePath("/quotations");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Void failed: ${msg}`);
    revalidatePath("/quotations");
    return fail(msg);
  }
}
