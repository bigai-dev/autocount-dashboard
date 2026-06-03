"use server";

import { revalidatePath } from "next/cache";
import autocount, { friendly } from "@/lib/autocount";
import { setFlash } from "@/lib/flash";
import { ok, fail, type ActionResult } from "@/lib/action-result";

function buildDebtorModel(form: FormData) {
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

export async function createDebtor(form: FormData): Promise<ActionResult> {
  const accNo = form.get("accNo") as string;
  try {
    await autocount.post("/debtor", buildDebtorModel(form));
    await setFlash("success", `Debtor ${accNo} created`);
    revalidatePath("/debtors");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Create failed: ${msg}`);
    revalidatePath("/debtors");
    return fail(msg);
  }
}

export async function updateDebtor(code: string, form: FormData): Promise<ActionResult> {
  try {
    await autocount.put("/debtor", buildDebtorModel(form), { params: { code } });
    await setFlash("success", `Debtor ${code} updated`);
    revalidatePath("/debtors");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Update failed: ${msg}`);
    revalidatePath("/debtors");
    return fail(msg);
  }
}

export async function deleteDebtor(code: string): Promise<ActionResult> {
  try {
    await autocount.delete("/debtor", { params: { code } });
    await setFlash("success", `Debtor ${code} deleted`);
    revalidatePath("/debtors");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Delete failed: ${msg}`);
    revalidatePath("/debtors");
    return fail(msg);
  }
}
