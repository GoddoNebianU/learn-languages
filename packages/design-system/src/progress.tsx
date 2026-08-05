import React, { useId } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./cn";
import { transition } from "./_shared";

/**
 * Progress 进度条组件
 *
 * Design System 中的进度条组件，用于显示任务完成进度。
 *
 * @example
 * ```tsx
 * // 默认进度条
 * <Progress value={60} />
 *
 * // 不同尺寸
 * <Progress value={60} size="sm" />
 * <Progress value={60} size="lg" />
 *
 * // 不同变体
 * <Progress variant="success" value={100} />
 * <Progress variant="warning" value={75} />
 * <Progress variant="error" value={30} />
 *
 * // 无标签
 * <Progress value={60} showLabel={false} />
 * ```
 */

/**
 * Progress 变体样式
 */
const progressVariants = cva(
  // 基础样式
  cn("overflow-hidden rounded-full bg-background-tertiary", transition),
  {
    variants: {
      size: {
        sm: "h-1.5",
        md: "h-2",
        lg: "h-3",
      },
      variant: {
        default: "[&>*]:bg-primary-500",
        info: "[&>*]:bg-info-500",
        success: "[&>*]:bg-success-500",
        warning: "[&>*]:bg-warning-500",
        error: "[&>*]:bg-error-500",
      },
    },
    defaultVariants: {
      size: "md",
      variant: "default",
    },
  },
);

interface ProgressProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof progressVariants> {
  value: number;
  showLabel?: boolean;
  label?: string;
  indeterminate?: boolean;
  "aria-label"?: string;
}

/**
 * Progress 进度条组件
 */
export function Progress({
  value = 0,
  size = "md",
  variant = "default",
  showLabel = true,
  label,
  indeterminate = false,
  className,
  "aria-label": ariaLabel,
  ...props
}: ProgressProps) {
  const clampedValue = Number.isFinite(value)
    ? Math.min(100, Math.max(0, value))
    : 0;

  const labelId = useId();

  const formatLabel = () => {
    if (label !== undefined) return label;
    return `${Math.round(clampedValue)}%`;
  };

  return (
    <div className={cn("w-full", className)} {...props}>
      <div className="mb-1 flex items-center justify-between">
        <div className="flex-1">
          <div
            className={cn(progressVariants({ size, variant }))}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={indeterminate ? undefined : clampedValue}
            aria-valuetext={indeterminate ? "indeterminate" : undefined}
            aria-label={ariaLabel}
            aria-labelledby={showLabel ? labelId : undefined}
          >
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500 ease-out",
                indeterminate && "animate-pulse",
              )}
              style={{ width: `${clampedValue}%` }}
            />
          </div>
        </div>
        {showLabel && (
          <div
            id={labelId}
            className="ml-3 min-w-12 text-right text-sm font-medium text-foreground"
          >
            {formatLabel()}
          </div>
        )}
      </div>
    </div>
  );
}
