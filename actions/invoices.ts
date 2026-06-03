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

function buildInvoiceModel(form: FormData) {
  const defaultAccNo = (form.get("defaultAccNo") as string) || "500-0000";
  return {
    master: {
      docDate: form.get("docDate") as string,
      debtorCode: form.get("debtorCode") as string,
      debtorName: (form.get("debtorName") as string) || (form.get("debtorCode") as string),
      creditTerm: (form.get("creditTerm") as string) || "C.O.D.",
      salesLocation: (form.get("salesLocation") as string) || "MAIN",
      description: (form.get("description") as string) || "",
      remark1: (form.get("remark1") as string) || "",
    },
    details: parseLines(form, defaultAccNo),
  };
}

export async function createInvoice(form: FormData): Promise<ActionResult> {
  try {
    await autocount.post("/invoice", buildInvoiceModel(form));
    await setFlash("success", "Invoice created");
    revalidatePath("/invoices");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Create failed: ${msg}`);
    revalidatePath("/invoices");
    return fail(msg);
  }
}

export async function updateInvoice(docNo: string, form: FormData): Promise<ActionResult> {
  try {
    await autocount.put("/invoice", buildInvoiceModel(form), { params: { docNo } });
    await setFlash("success", `Invoice ${docNo} updated`);
    revalidatePath("/invoices");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Update failed: ${msg}`);
    revalidatePath("/invoices");
    return fail(msg);
  }
}

export async function deleteInvoice(docNo: string): Promise<ActionResult> {
  try {
    await autocount.delete("/invoice", { params: { docNo } });
    await setFlash("success", `Invoice ${docNo} deleted`);
    revalidatePath("/invoices");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Delete failed: ${msg}`);
    revalidatePath("/invoices");
    return fail(msg);
  }
}
