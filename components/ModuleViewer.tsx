"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody } from "@/components/ui/dialog";
import { StructuredViewer } from "@/components/StructuredViewer";

interface Props {
  moduleKey: string;
  singular: string;
  trigger: React.ReactNode;
  id: string;
}

export function ModuleViewer({ moduleKey, singular, trigger, id }: Props) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setError(null);
      setLoading(true);
      setData(null);
      try {
        const res = await fetch(`/api/modules/${moduleKey}/${encodeURIComponent(id)}`);
        if (!res.ok) throw new Error(`Load failed: ${res.status}`);
        setData(await res.json());
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <span onClick={() => handleOpenChange(true)}>{trigger}</span>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{singular} Details</DialogTitle>
        </DialogHeader>
        <DialogBody>
          {error ? (
            <div className="p-3 rounded bg-red-50 text-red-700 text-sm">Load failed: {error}</div>
          ) : loading ? (
            <div className="text-center py-12 text-slate-500 text-sm">Loading…</div>
          ) : (
            <StructuredViewer data={data} />
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
