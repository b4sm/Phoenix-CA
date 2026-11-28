import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-primary/20 text-primary',
        secondary: 'bg-secondary text-secondary-foreground',
        destructive: 'bg-destructive/20 text-destructive',
        outline: 'border border-border text-foreground',
        critical: 'bg-red-900/40 text-red-300 border border-red-700/50',
        high: 'bg-orange-900/40 text-orange-300 border border-orange-700/50',
        medium: 'bg-yellow-900/40 text-yellow-300 border border-yellow-700/50',
        low: 'bg-blue-900/40 text-blue-300 border border-blue-700/50',
      },
    },
    defaultVariants: { variant: 'default' },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };

