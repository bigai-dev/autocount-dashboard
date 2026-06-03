"use server";

import { revalidatePath } from "next/cache";
import autocount, { friendly } from "@/lib/autocount";
import { setFlash } from "@/lib/flash";
import { ok, fail, type ActionResult } from "@/lib/action-result";

function buildPaymentModel(form: FormData) {
  const amount = Number((form.get("amount") as string) || 0);
  return {
    master: {
      docType: (form.get("docType") as string) || "PV",
      journalType: (form.get("journalType") as string) || "BANK",
      docDate: form.get("docDate") as string,
      currencyCode: (form.get("currencyCode") as string) || "MYR",
      dealWith: (form.get("dealWith") as string) || "",
      description: (form.get("description") as string) || "",
    },
    details: [
      {
        accNo: (form.get("accNo") as string) || "500-0000",
        description: (form.get("description") as string) || "",
        amount,
      },
    ],
    paymentDetails: [
      {
        paymentMethod: (form.get("paymentMethod") as string) || "CASH",
        paymentAmt: amount,
        paymentBy: (form.get("paymentBy") as string) || "",
      },
    ],
  };
}

export async function createPayment(form: FormData): Promise<ActionResult> {
  try {
    await autocount.post("/payment", buildPaymentModel(form));
    await setFlash("success", "Payment recorded");
    revalidatePath("/payments");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Create failed: ${msg}`);
    revalidatePath("/payments");
    return fail(msg);
  }
}

export async function updatePayment(docNo: string, form: FormData): Promise<ActionResult> {
  try {
    await autocount.put("/payment", buildPaymentModel(form), { params: { docNo } });
    await setFlash("success", `Payment ${docNo} updated`);
    revalidatePath("/payments");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Update failed: ${msg}`);
    revalidatePath("/payments");
    return fail(msg);
  }
}

export async function deletePayment(docNo: string): Promise<ActionResult> {
  try {
    await autocount.delete("/payment", { params: { docNo } });
    await setFlash("success", `Payment ${docNo} deleted`);
    revalidatePath("/payments");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Delete failed: ${msg}`);
    revalidatePath("/payments");
    return fail(msg);
  }
}
