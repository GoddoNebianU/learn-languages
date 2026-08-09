import React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./cn";

const textVariants = cva("", {
  variants: {
    size: {
      xs: "text-xs",
      sm: "text-sm",
      md: "text-base",
      lg: "text-lg",
    },
    weight: {
      normal: "font-normal",
      medium: "font-medium",
      semibold: "font-semibold",
      bold: "font-bold",
    },
    tone: {
      default: "text-foreground",
      secondary: "text-foreground-secondary",
      muted: "text-muted-foreground",
    },
    align: {
      left: "text-left",
      center: "text-center",
      right: "text-right",
    },
  },
  defaultVariants: {
    size: "md",
    weight: "normal",
    tone: "default",
    align: "left",
  },
});

type TextAs = "span" | "p" | "div" | "strong" | "em" | "label";

interface TextProps
  extends
    React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof textVariants> {
  as?: TextAs;
}

export function Text({
  size,
  weight,
  tone,
  align,
  as: Component = "span",
  className,
  children,
  ...props
}: TextProps) {
  // D7：strong/em 在 preflight 之后仍保留浏览器语义——在 cn() 中置于
  // className 之后，使 tailwind-merge 保留最后一个（冲突的）utility。
  const semanticClass =
    Component === "strong" ? "font-bold" : Component === "em" ? "italic" : "";
  return (
    <Component
      className={cn(
        textVariants({ size, weight, tone, align }),
        className,
        semanticClass,
      )}
      {...props}
    >
      {children}
    </Component>
  );
}
