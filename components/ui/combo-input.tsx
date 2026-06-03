import * as React from "react";
import { cn } from "@/lib/utils";

interface Props extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "list"> {
  options: string[];
  listId: string;
}

const ComboInput = React.forwardRef<HTMLInputElement, Props>(
  ({ className, options, listId, ...props }, ref) => (
    <>
      <input
        ref={ref}
        list={listId}
        autoComplete="off"
        className={cn(
          "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        {...props}
      />
      <datalist id={listId}>
        {options.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </>
  )
);
ComboInput.displayName = "ComboInput";

export { ComboInput };
