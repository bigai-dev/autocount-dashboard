"use server";

import { revalidatePath } from "next/cache";
import autocount, { friendly } from "@/lib/autocount";
import { setFlash } from "@/lib/flash";
import { MODULES } from "@/lib/modules";
import { getPath } from "@/lib/helpers";
import { ok, fail, type ActionResult } from "@/lib/action-result";

function getCfg(moduleKey: string) {
  const cfg = MODULES[moduleKey];
  if (!cfg) throw new Error(`Unknown module: ${moduleKey}`);
  return cfg;
}

export async function createModuleRecord(moduleKey: string, form: FormData): Promise<ActionResult> {
  const cfg = getCfg(moduleKey);
  const json = (form.get("json") as string) || "{}";
  try {
    const payload = JSON.parse(json);
    await autocount.post(cfg.basePath, payload);
    const id = getPath<string>(payload, cfg.idPath) || "";
    await setFlash("success", `${cfg.singular} ${id} created`);
    revalidatePath(`/${moduleKey}`);
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Create failed: ${msg}`);
    revalidatePath(`/${moduleKey}`);
    return fail(msg);
  }
}

export async function updateModuleRecord(moduleKey: string, id: string, form: FormData): Promise<ActionResult> {
  const cfg = getCfg(moduleKey);
  const json = (form.get("json") as string) || "{}";
  try {
    const payload = JSON.parse(json);
    await autocount.put(cfg.basePath, payload, { params: { [cfg.idParam]: id } });
    await setFlash("success", `${cfg.singular} ${id} updated`);
    revalidatePath(`/${moduleKey}`);
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Update failed: ${msg}`);
    revalidatePath(`/${moduleKey}`);
    return fail(msg);
  }
}

export async function deleteModuleRecord(moduleKey: string, id: string): Promise<ActionResult> {
  const cfg = getCfg(moduleKey);
  try {
    await autocount.delete(cfg.basePath, { params: { [cfg.idParam]: id } });
    await setFlash("success", `${cfg.singular} ${id} deleted`);
    revalidatePath(`/${moduleKey}`);
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Delete failed: ${msg}`);
    revalidatePath(`/${moduleKey}`);
    return fail(msg);
  }
}

export async function voidModuleRecord(moduleKey: string, id: string): Promise<ActionResult> {
  const cfg = getCfg(moduleKey);
  if (!cfg.hasVoid) {
    await setFlash("error", `${cfg.singular} does not support void`);
    return fail("Void not supported");
  }
  try {
    await autocount.post(cfg.basePath + "/void", null, { params: { [cfg.idParam]: id } });
    await setFlash("success", `${cfg.singular} ${id} voided`);
    revalidatePath(`/${moduleKey}`);
    return ok();
  } catch (e) {
    const msg = friendly(e);
    await setFlash("error", `Void failed: ${msg}`);
    revalidatePath(`/${moduleKey}`);
    return fail(msg);
  }
}
