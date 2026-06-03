"use client";

import { useState, useTransition } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { StructuredEditor } from "@/components/StructuredEditor";
import { createModuleRecord, updateModuleRecord } from "@/actions/modules";

interface Props {
  moduleKey: string;
  singular: string;
  template: unknown;
  mode: "create" | "edit";
  trigger: React.ReactNode;
  initialId?: string;
}

export function ModuleEditor({ moduleKey, singular, template, mode, trigger, initialId }: Props) {
  const [open, setOpen] = useState(false);
  const [record, setRecord] = useState<unknown>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) { setRecord(null); return; }
    if (mode === "edit" && initialId) {
      setLoadError(null);
      setRecord(null);
      try {
        const res = await fetch(`/api/modules/${moduleKey}/${encodeURIComponent(initialId)}`);
        if (!res.ok) throw new Error(`Load failed: ${res.status}`);
        setRecord(await res.json());
      } catch (e) {
        setLoadError((e as Error).message);
      }
    } else if (mode === "create") {
      setRecord(structuredClone(template));
    }
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData();
    form.set("json", JSON.stringify(record));
    startTransition(async () => {
      const result = mode === "edit" && initialId
        ? await updateModuleRecord(moduleKey, initialId, form)
        : await createModuleRecord(moduleKey, form);
      if (result.ok) setOpen(false);
    });
  }

  const ready = record !== null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <span onClick={() => handleOpenChange(true)}>{trigger}</span>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? `New ${singular}` : `Edit ${singular} ${initialId}`}</DialogTitle>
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
          <form onSubmit={onSubmit}>
            <DialogBody>
              <StructuredEditor
                value={record}
                onChange={setRecord}
                editMode={mode === "edit"}
              />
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
