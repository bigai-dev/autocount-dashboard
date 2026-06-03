"use client";

import { useTransition } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";

interface Props {
  action: () => Promise<ActionResult>;
  message: string;
  label: string;
  variant?: ButtonProps["variant"];
}

export function ConfirmForm({ action, message, label, variant = "ghost" }: Props) {
  const [pending, startTransition] = useTransition();
  function handleClick() {
    if (!confirm(message)) return;
    startTransition(async () => {
      await action();
      // Result is irrelevant — flash already shown by Server Action.
    });
  }
  return (
    <Button
      type="button"
      variant={variant}
      size="sm"
      disabled={pending}
      onClick={handleClick}
      className="text-xs h-auto px-2 py-1 hover:underline"
    >
      {pending ? "…" : label}
    </Button>
  );
}
