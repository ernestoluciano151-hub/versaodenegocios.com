import * as React from 'react'
import { cn } from '@/lib/utils'

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: string
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, ...props }, ref) => (
    <div className="w-full">
      <textarea
        ref={ref}
        className={cn(
          'flex min-h-[100px] w-full rounded-2xl border border-vn-border bg-vn-solid text-vn-text px-3.5 py-2 text-base sm:text-sm placeholder:text-vn-muted focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent disabled:cursor-not-allowed disabled:opacity-50 resize-y',
          error && 'border-red-500',
          className
        )}
        aria-invalid={error ? true : undefined}
        {...props}
      />
      {error && <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-300">{error}</p>}
    </div>
  )
)
Textarea.displayName = 'Textarea'

export { Textarea }
