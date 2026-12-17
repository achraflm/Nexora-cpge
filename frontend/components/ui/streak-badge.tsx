"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { StreakMark } from "@/components/ui/nexora-icons"
import { cn } from "@/lib/utils"

interface StreakResponse {
  length: number
  frequency: "daily" | "weekly" | "monthly"
}

const streakBadgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-lg text-slate-900 transition-colors dark:text-slate-100",
  {
    variants: {
      size: {
        sm: "px-2 py-0.5 text-sm",
        default: "px-3 py-1.5 text-sm",
        lg: "px-4 py-2 text-base",
      },
    },
    defaultVariants: { size: "default" },
  }
)

interface StreakBadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof streakBadgeVariants> {
  length?: number
  frequency?: StreakResponse["frequency"]
  subtitle?: string
  icon?: React.ReactNode
}

const units = {
  daily: ["jour", "jours"],
  weekly: ["semaine", "semaines"],
  monthly: ["mois", "mois"],
}

const iconSizes = {
  sm: 20,
  default: 24,
  lg: 28,
}

const StreakBadge = React.forwardRef<HTMLDivElement, StreakBadgeProps>(
  ({ className, size = "default", length = 0, frequency = "daily", subtitle = "Régularité", icon, ...props }, ref) => {
    const unit = units[frequency][length === 1 ? 0 : 1]
    const iconSize = iconSizes[size ?? "default"]

    return (
      <div
        ref={ref}
        role="status"
        aria-label={`${subtitle || "Régularité"} : ${length} ${unit} de suite`}
        className={cn(streakBadgeVariants({ size }), className)}
        {...props}
      >
        <span className="inline-flex shrink-0 items-center justify-center" aria-hidden="true">
          {icon ?? <StreakMark size={iconSize} days={length} />}
        </span>
        <span className="font-bold tabular-nums tracking-tight" aria-hidden="true">
          {length}
        </span>
        {subtitle && (
          <span className="hidden text-[11px] font-normal text-slate-500 sm:inline dark:text-slate-400" aria-hidden="true">
            · {subtitle}
          </span>
        )}
      </div>
    )
  }
)
StreakBadge.displayName = "StreakBadge"

export { StreakBadge, streakBadgeVariants }
export type { StreakBadgeProps, StreakResponse }
