"use client";

import { useState, useTransition } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { SmartSelect } from "@/components/ui/smart-select";
import { Textarea } from "@/components/ui/textarea";
import { createPayment, updatePayment } from "@/actions/payments";

interface PartyOpt { code: string; name: string }
interface AccountOpt { code: string; description: string }

interface PaymentRecord {
  master?: {
    docNo?: string;
    docType?: string;
    journalType?: string;
    docDate?: string;
    currencyCode?: string;
    dealWith?: string;
    description?: string;
  };
  details?: { accNo?: string; description?: string; amount?: number }[];
  paymentDetails?: { paymentMethod?: string; paymentAmt?: number; paymentBy?: string }[];
}

interface Props {
  mode: "create" | "edit";
  trigger: React.ReactNode;
  initialDocNo?: string;
  debtors: PartyOpt[];
  creditors: PartyOpt[];
  accounts: AccountOpt[];
  currencies: string[];
}

const today = () => new Date().toISOString().slice(0, 10);

export function PaymentForm({ mode, trigger, initialDocNo, debtors, creditors, accounts, currencies }: Props) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [record, setRecord] = useState<PaymentRecord | null>(null);
  const [docType, setDocType] = useState("PV");
  const [loadError, setLoadError] = useState<string | null>(null);

  async function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) { setRecord(null); return; }
    if (mode === "edit" && initialDocNo) {
      setLoadError(null);
      setRecord(null);
      try {
        const res = await fetch(`/api/payments/${encodeURIComponent(initialDocNo)}`);
        if (!res.ok) throw new Error(`Load failed: ${res.status}`);
        const r = (await res.json()) as PaymentRecord;
        setRecord(r);
        setDocType(r.master?.docType || "PV");
      } catch (e) {
        setLoadError((e as Error).message);
      }
    } else if (mode === "create") {
      setRecord({});
      setDocType("PV");
    }
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = mode === "edit" && initialDocNo
        ? await updatePayment(initialDocNo, form)
        : await createPayment(form);
      if (result.ok) setOpen(false);
    });
  }

  const m = record?.master || {};
  const d = record?.details?.[0] || {};
  const pd = record?.paymentDetails?.[0] || {};
  const ready = record !== null;
  const partyList = docType === "OR" ? debtors : creditors;
  const partyLabel = docType === "OR" ? "Debtor (received from)" : "Creditor (paid to)";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <span onClick={() => handleOpenChange(true)}>{trigger}</span>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "New Payment" : `Edit Payment ${m.docNo || initialDocNo}`}</DialogTitle>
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
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label htmlFor="p-docType">Doc Type *</Label>
                  <NativeSelect id="p-docType" name="docType" required value={docType} onChange={(e) => setDocType(e.target.value)}>
                    <option value="PV">PV — Payment Voucher</option>
                    <option value="OR">OR — Official Receipt</option>
                  </NativeSelect>
                </div>
                <div>
                  <Label htmlFor="p-journalType">Journal *</Label>
                  <NativeSelect id="p-journalType" name="journalType" required defaultValue={m.journalType || "BANK"}>
                    <option value="BANK">BANK</option>
                    <option value="CASH">CASH</option>
                  </NativeSelect>
                </div>
                <div>
                  <Label htmlFor="p-docDate">Doc Date *</Label>
                  <Input id="p-docDate" name="docDate" type="date" required defaultValue={m.docDate?.slice(0, 10) || today()} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="p-dealWith">{partyLabel}</Label>
                  <NativeSelect id="p-dealWith" name="dealWith" defaultValue={m.dealWith || ""}>
                    <option value="">— None —</option>
                    {partyList.map((p) => (
                      <option key={p.code} value={p.code}>{p.code} — {p.name}</option>
                    ))}
                  </NativeSelect>
                </div>
                <div>
                  <Label>Currency *</Label>
                  <SmartSelect
                    name="currencyCode"
                    required
                    options={currencies}
                    defaultValue={m.currencyCode || "MYR"}
                    placeholder="e.g. USD"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label htmlFor="p-accNo">Account *</Label>
                  <NativeSelect id="p-accNo" name="accNo" required defaultValue={d.accNo || ""}>
                    {accounts.length === 0 && <option value="">No accounts loaded</option>}
                    {accounts.map((a) => (
                      <option key={a.code} value={a.code}>{a.code} — {a.description}</option>
                    ))}
                  </NativeSelect>
                </div>
                <div>
                  <Label htmlFor="p-amount">Amount *</Label>
                  <Input id="p-amount" name="amount" type="number" step="0.01" required defaultValue={String(d.amount ?? "")} />
                </div>
                <div>
                  <Label htmlFor="p-paymentMethod">Method</Label>
                  <NativeSelect id="p-paymentMethod" name="paymentMethod" defaultValue={pd.paymentMethod || "CASH"}>
                    <option value="CASH">CASH</option>
                    <option value="CHEQUE">CHEQUE</option>
                    <option value="TT">TT — Telegraphic Transfer</option>
                    <option value="CARD">CARD</option>
                    <option value="OTHER">OTHER</option>
                  </NativeSelect>
                </div>
              </div>
              <div>
                <Label htmlFor="p-description">Description</Label>
                <Textarea id="p-description" name="description" rows={2} defaultValue={m.description || ""} />
              </div>
              <div>
                <Label htmlFor="p-paymentBy">Payment By / Reference</Label>
                <Input id="p-paymentBy" name="paymentBy" defaultValue={pd.paymentBy || ""} />
              </div>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save Payment"}
            </Button>
          </DialogFooter>
        </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
