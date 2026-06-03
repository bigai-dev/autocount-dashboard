"use client";

import { useState, useTransition } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SmartSelect } from "@/components/ui/smart-select";
import { Textarea } from "@/components/ui/textarea";
import { createDebtor, updateDebtor } from "@/actions/debtors";

export interface DebtorRecord {
  accNo?: string;
  companyName?: string;
  emailAddress?: string;
  phone1?: string;
  attention?: string;
  address?: string;
  currencyCode?: string;
  creditTerm?: string;
}

interface Props {
  mode: "create" | "edit";
  trigger: React.ReactNode;
  initialCode?: string;
  creditTerms: string[];
  currencies: string[];
}

function ensureOption(values: string[], v: string | undefined): string[] {
  if (!v || values.includes(v)) return values;
  return [...values, v];
}

export function DebtorForm({ mode, trigger, initialCode, creditTerms, currencies }: Props) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [record, setRecord] = useState<DebtorRecord | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  async function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) { setRecord(null); return; }
    if (mode === "edit" && initialCode) {
      setLoadError(null);
      setRecord(null);
      try {
        const res = await fetch(`/api/debtors/${encodeURIComponent(initialCode)}`);
        if (!res.ok) throw new Error(`Load failed: ${res.status}`);
        setRecord(await res.json());
      } catch (e) {
        setLoadError((e as Error).message);
      }
    } else if (mode === "create") {
      setRecord({ currencyCode: "MYR", creditTerm: "C.O.D." });
    }
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = mode === "edit" && initialCode
        ? await updateDebtor(initialCode, form)
        : await createDebtor(form);
      if (result.ok) setOpen(false);
    });
  }

  const r = record ?? {};
  const creditTermOptions = ensureOption(creditTerms, r.creditTerm);
  const currencyOptions = ensureOption(currencies, r.currencyCode);
  const ready = record !== null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <span onClick={() => handleOpenChange(true)}>{trigger}</span>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "New Debtor" : `Edit Debtor ${initialCode}`}</DialogTitle>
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
        <form id="debtor-form" onSubmit={onSubmit} key={r.accNo || "new"}>
          <DialogBody>
            <div className="space-y-3">
              <div>
                <Label htmlFor="accNo">Account No *</Label>
                <Input
                  id="accNo"
                  name="accNo"
                  required
                  placeholder="300-C001"
                  defaultValue={r.accNo || ""}
                  readOnly={mode === "edit"}
                />
              </div>
              <div>
                <Label htmlFor="companyName">Company Name *</Label>
                <Input id="companyName" name="companyName" required defaultValue={r.companyName || ""} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="attention">Attention</Label>
                  <Input id="attention" name="attention" defaultValue={r.attention || ""} />
                </div>
                <div>
                  <Label htmlFor="phone1">Phone</Label>
                  <Input id="phone1" name="phone1" defaultValue={r.phone1 || ""} />
                </div>
              </div>
              <div>
                <Label htmlFor="emailAddress">Email</Label>
                <Input id="emailAddress" name="emailAddress" type="email" defaultValue={r.emailAddress || ""} />
              </div>
              <div>
                <Label htmlFor="address">Address</Label>
                <Textarea id="address" name="address" rows={2} defaultValue={r.address || ""} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Credit Term *</Label>
                  <SmartSelect
                    name="creditTerm"
                    required
                    options={creditTermOptions}
                    defaultValue={r.creditTerm || creditTermOptions[0] || "C.O.D."}
                    placeholder="e.g. 30 DAYS"
                  />
                </div>
                <div>
                  <Label>Currency *</Label>
                  <SmartSelect
                    name="currencyCode"
                    required
                    options={currencyOptions}
                    defaultValue={r.currencyCode || "MYR"}
                    placeholder="e.g. USD"
                  />
                </div>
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
