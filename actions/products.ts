"use server";

import { revalidatePath } from "next/cache";
import autocount, { friendly } from "@/lib/autocount";
import { setFlash } from "@/lib/flash";
import { ok, fail, type ActionResult } from "@/lib/action-result";

function buildProductInput(form: FormData) {
  const num = (k: string) => {
    const v = form.get(k);
    if (v == null || v === "") return 0;
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  return {
    product: {
      productCode:   form.get("productCode") as string,
      productName:   form.get("productName") as string,
      productType:   (form.get("productType") as string) || "I",
      status:        (form.get("status") as string) || "A",
      unit:          (form.get("unit") as string) || "UNIT",
      price:         num("price"),
      cost:          num("cost"),
      furtherDescription: (form.get("furtherDescription") as string) || "",
    },
  };
}

export async function createProduct(form: FormData): Promise<ActionResult> {
  const code = form.get("productCode") as string;
  try {
    await autocount.post("/product", buildProductInput(form));
    await setFlash("success", `Product ${code} created`);
    revalidatePath("/products");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Create failed: ${msg}`);
    revalidatePath("/products");
    return fail(msg);
  }
}

export async function updateProduct(code: string, form: FormData): Promise<ActionResult> {
  try {
    await autocount.put("/product", buildProductInput(form), { params: { code } });
    await setFlash("success", `Product ${code} updated`);
    revalidatePath("/products");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Update failed: ${msg}`);
    revalidatePath("/products");
    return fail(msg);
  }
}

export async function deleteProduct(code: string): Promise<ActionResult> {
  try {
    await autocount.delete("/product", { params: { code } });
    await setFlash("success", `Product ${code} deleted`);
    revalidatePath("/products");
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Delete failed: ${msg}`);
    revalidatePath("/products");
    return fail(msg);
  }
}
