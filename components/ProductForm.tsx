"use client";

import { useState, useTransition } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { createProduct, updateProduct } from "@/actions/products";

interface ProductMaster {
  productCode?: string;
  productName?: string;
  productType?: string;   // "I" = item, "S" = service
  status?: string;        // "A" = active, "I" = inactive
  unit?: string;
  price?: number;
  cost?: number;
  furtherDescription?: string;
}

interface Props {
  mode: "create" | "edit";
  trigger: React.ReactNode;
  initialCode?: string;
}

export function ProductForm({ mode, trigger, initialCode }: Props) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [record, setRecord] = useState<ProductMaster | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  async function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) { setRecord(null); return; }
    if (mode === "edit" && initialCode) {
      setLoadError(null);
      setRecord(null);
      try {
        const res = await fetch(`/api/products/${encodeURIComponent(initialCode)}`);
        if (!res.ok) throw new Error(`Load failed: ${res.status}`);
        const wrapped = (await res.json()) as { product?: ProductMaster };
        setRecord(wrapped.product || {});
      } catch (e) {
        setLoadError((e as Error).message);
      }
    } else if (mode === "create") {
      setRecord({ productType: "I", status: "A", unit: "UNIT", price: 0, cost: 0 });
    }
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = mode === "edit" && initialCode
        ? await updateProduct(initialCode, form)
        : await createProduct(form);
      if (result.ok) setOpen(false);
    });
  }

  const r = record ?? {};
  const ready = record !== null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <span onClick={() => handleOpenChange(true)}>{trigger}</span>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "New Product" : `Edit Product ${initialCode}`}</DialogTitle>
        </DialogHeader>
        {!ready ? (
          <DialogBody>
            {loadError ? (
              <div className="p-2 rounded bg-red-50 text-red-700 text-xs">Load failed: {loadError}</div>
            ) : (
              <div className="text-center py-12 text-slate-500 text-sm">Loading…</div>
            )}
          </DialogBody>
        ) : (
        <form onSubmit={onSubmit} key={r.productCode || "new"}>
          <DialogBody>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="p-productCode">Product Code *</Label>
                  <Input
                    id="p-productCode"
                    name="productCode"
                    required
                    placeholder="P-001"
                    defaultValue={r.productCode || ""}
                    readOnly={mode === "edit"}
                  />
                </div>
                <div>
                  <Label htmlFor="p-productType">Type *</Label>
                  <NativeSelect id="p-productType" name="productType" required defaultValue={r.productType || "I"}>
                    <option value="I">Item</option>
                    <option value="S">Service</option>
                  </NativeSelect>
                </div>
              </div>
              <div>
                <Label htmlFor="p-productName">Product Name *</Label>
                <Input id="p-productName" name="productName" required defaultValue={r.productName || ""} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label htmlFor="p-unit">Unit (UOM)</Label>
                  <Input id="p-unit" name="unit" defaultValue={r.unit || "UNIT"} maxLength={8} />
                </div>
                <div>
                  <Label htmlFor="p-price">Price</Label>
                  <Input id="p-price" name="price" type="number" step="0.01" defaultValue={String(r.price ?? 0)} />
                </div>
                <div>
                  <Label htmlFor="p-cost">Cost</Label>
                  <Input id="p-cost" name="cost" type="number" step="0.01" defaultValue={String(r.cost ?? 0)} />
                </div>
              </div>
              <div>
                <Label htmlFor="p-status">Status *</Label>
                <NativeSelect id="p-status" name="status" required defaultValue={r.status || "A"}>
                  <option value="A">Active</option>
                  <option value="I">Inactive</option>
                </NativeSelect>
              </div>
              <div>
                <Label htmlFor="p-furtherDescription">Notes</Label>
                <Textarea id="p-furtherDescription" name="furtherDescription" rows={2} defaultValue={r.furtherDescription || ""} />
              </div>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
