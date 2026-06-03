"use server";

import { revalidatePath } from "next/cache";
import autocount, { friendly } from "@/lib/autocount";
import { setFlash } from "@/lib/flash";
import { ok, fail, type ActionResult } from "@/lib/action-result";

function buildCreditorModel(form: FormData) {
  return {
    accNo: form.get("accNo") as string,
    companyName: form.get("companyName") as string,
    emailAddress: (form.get("emailAddress") as string) || "",
    phone1: (form.get("phone1") as string) || "",
    attention: (form.get("attention") as string) || "",
    address: (form.get("address") as string) || "",
    currencyCode: (form.get("currencyCode") as string) || "MYR",
    creditTerm: (form.get("creditTerm") as string) || "C.O.D.",
    isActive: true,
  };
}

export async function createCreditor(form: FormData): Promise<ActionResult> {
  const accNo = form.get("accNo") as string;
  try {
    await autocount.post("/creditor", buildCreditorModel(form));
    await setFlash("success", `Creditor ${accNo} created`);
    revalidatePath("/creditors");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Create failed: ${msg}`);
    revalidatePath("/creditors");
    return fail(msg);
  }
}

export async function updateCreditor(code: string, form: FormData): Promise<ActionResult> {
  try {
    await autocount.put("/creditor", buildCreditorModel(form), { params: { code } });
    await setFlash("success", `Creditor ${code} updated`);
    revalidatePath("/creditors");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Update failed: ${msg}`);
    revalidatePath("/creditors");
    return fail(msg);
  }
}

export async function deleteCreditor(code: string): Promise<ActionResult> {
  try {
    await autocount.delete("/creditor", { params: { code } });
    await setFlash("success", `Creditor ${code} deleted`);
    revalidatePath("/creditors");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Delete failed: ${msg}`);
    revalidatePath("/creditors");
    return fail(msg);
  }
}
