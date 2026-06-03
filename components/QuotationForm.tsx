"use client";

import { useState, useTransition } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { SmartSelect } from "@/components/ui/smart-select";
import { Textarea } from "@/components/ui/textarea";
import { LineItemsEditor, type LineItem } from "@/components/LineItemsEditor";
import { createQuotation, updateQuotation } from "@/actions/quotations";

interface DebtorOpt { code: string; name: string; creditTerm: string }
interface LocationOpt { code: string; description: string; isDefault?: boolean }
interface AccountOpt { code: string; description: string }

interface QuoteRecord {
  master?: {
    docNo?: string;
    docDate?: string;
    debtorCode?: string;
    debtorName?: string;
    creditTerm?: string;
    salesLocation?: string;
    validity?: string;
    description?: string;
    remark1?: string;
  };
  details?: { description?: string; qty?: number; unitPrice?: number }[];
}

interface Props {
  mode: "create" | "edit";
  trigger: React.ReactNode;
  initialDocNo?: string;
  debtors: DebtorOpt[];
  locations: LocationOpt[];
  accounts: AccountOpt[];
  creditTerms: string[];
}

const today = () => new Date().toISOString().slice(0, 10);

function ensureOption(values: string[], v: string | undefined): string[] {
  if (!v || values.includes(v)) return values;
  return [...values, v];
}

export function QuotationForm({ mode, trigger, initialDocNo, debtors, locations, accounts, creditTerms }: Props) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [record, setRecord] = useState<QuoteRecord | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  async function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) { setRecord(null); return; }
    if (mode === "edit" && initialDocNo) {
      setLoadError(null);
      setRecord(null);
      try {
        const res = await fetch(`/api/quotations/${encodeURIComponent(initialDocNo)}`);
        if (!res.ok) throw new Error(`Load failed: ${res.status}`);
        setRecord(await res.json());
      } catch (e) {
        setLoadError((e as Error).message);
      }
    } else if (mode === "create") {
      setRecord({ master: { docDate: today(), creditTerm: "C.O.D.", validity: "30 DAYS" } });
    }
  }

  function onDebtorChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const opt = e.target.options[e.target.selectedIndex];
    const form = e.target.form;
    if (!form) return;
    (form.querySelector('[name="debtorName"]') as HTMLInputElement).value = opt.dataset.name || "";
    const term = opt.dataset.creditterm;
    if (term) {
      const ct = form.querySelector('[name="creditTerm"]') as HTMLInputElement | null;
      if (ct) ct.value = term;
    }
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = mode === "edit" && initialDocNo
        ? await updateQuotation(initialDocNo, form)
        : await createQuotation(form);
      if (result.ok) setOpen(false);
    });
  }

  const m = record?.master || {};
  const lines: LineItem[] = (record?.details || []).map((d) => ({
    description: d.description || "",
    qty: d.qty ?? 1,
    unitPrice: d.unitPrice ?? 0,
  }));
  const creditTermOptions = ensureOption(creditTerms, m.creditTerm);
  const ready = record !== null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <span onClick={() => handleOpenChange(true)}>{trigger}</span>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "New Quotation" : `Edit Quotation ${m.docNo || initialDocNo}`}</DialogTitle>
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
        <form onSubmit={onSubmit} key={m.docNo || "new"}>
          <DialogBody>
            <input type="hidden" name="debtorName" defaultValue={m.debtorName || ""} />
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="q-debtorCode">Debtor *</Label>
                  <NativeSelect id="q-debtorCode" name="debtorCode" required defaultValue={m.debtorCode || ""} onChange={onDebtorChange}>
                    <option value="">Select debtor…</option>
                    {debtors.map((d) => (
                      <option key={d.code} value={d.code} data-name={d.name} data-creditterm={d.creditTerm}>
                        {d.code} — {d.name}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div>
                  <Label htmlFor="q-docDate">Doc Date *</Label>
                  <Input id="q-docDate" name="docDate" type="date" required defaultValue={m.docDate?.slice(0, 10) || today()} />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label htmlFor="q-salesLocation">Sales Location *</Label>
                  <NativeSelect id="q-salesLocation" name="salesLocation" required defaultValue={m.salesLocation || locations.find(l => l.isDefault)?.code || "MAIN"}>
                    {locations.length === 0 && <option value="MAIN">MAIN</option>}
                    {locations.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.code}{l.description ? ` — ${l.description}` : ""}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div>
                  <Label>Credit Term *</Label>
                  <SmartSelect
                    name="creditTerm"
                    required
                    options={creditTermOptions}
                    defaultValue={m.creditTerm || creditTermOptions[0] || "C.O.D."}
                    placeholder="e.g. 30 DAYS"
                  />
                </div>
                <div>
                  <Label htmlFor="q-validity">Validity</Label>
                  <Input id="q-validity" name="validity" defaultValue={m.validity || "30 DAYS"} />
                </div>
              </div>
              <div>
                <Label htmlFor="q-defaultAccNo">Revenue Account *</Label>
                <NativeSelect id="q-defaultAccNo" name="defaultAccNo" required defaultValue="">
                  {accounts.length === 0 && <option value="">No postable accounts loaded</option>}
                  {accounts.map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} — {a.description}
                    </option>
                  ))}
                </NativeSelect>
                <p className="text-[11px] text-slate-500 mt-1">Only leaf (postable) accounts.</p>
              </div>
              <LineItemsEditor key={m.docNo || "new"} initial={lines} />
              <div>
                <Label htmlFor="q-description">Description</Label>
                <Input id="q-description" name="description" defaultValue={m.description || ""} />
              </div>
              <div>
                <Label htmlFor="q-remark1">Remarks</Label>
                <Textarea id="q-remark1" name="remark1" rows={2} defaultValue={m.remark1 || ""} />
              </div>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save Quotation"}
            </Button>
          </DialogFooter>
        </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
