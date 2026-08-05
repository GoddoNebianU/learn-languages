import React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "./cn";

interface SpinnerProps extends React.HTMLAttributes<HTMLSpanElement> {
  size?: number;
}

export const Spinner = React.forwardRef<HTMLSpanElement, SpinnerProps>(
  function Spinner({ size = 20, className, ...rest }, ref) {
    return (
      <span
        ref={ref}
        className={cn("inline-flex", className)}
        role="status"
        {...rest}
      >
        <Loader2
          style={{ width: size, height: size }}
          className="animate-spin"
          aria-hidden="true"
        />
      </span>
    );
  },
);
