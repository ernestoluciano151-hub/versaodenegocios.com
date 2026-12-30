import * as React from 'react'
import { cn } from '@/lib/utils'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'success' | 'warning' | 'outline'
}

const variantStyles = {
  default: 'bg-orange-500/15 text-vn-accent',
  secondary: 'bg-vn-hover text-vn-text',
  destructive: 'bg-red-500/15 text-red-700 dark:text-red-300',
  success: 'bg-green-500/15 text-green-700 dark:text-green-300',
  warning: 'bg-yellow-500/15 text-yellow-700 dark:text-yellow-300',
  outline: 'border border-vn-border text-vn-text',
}

function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        variantStyles[variant],
        className
      )}
      {...props}
    />
  )
}

export { Badge }
