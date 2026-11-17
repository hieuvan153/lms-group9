import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

export const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-maroon text-white shadow hover:bg-maroon-dark',
        secondary: 'border-transparent bg-gray-100 text-gray-900 hover:bg-gray-200',
        destructive: 'border-transparent bg-red-100 text-red-700 border-red-200',
        outline: 'text-gray-950 border-gray-300',
        active: 'border-transparent bg-emerald-50 text-emerald-700 border border-emerald-200',
        suspended: 'border-transparent bg-amber-50 text-amber-700 border border-amber-200',
        withdrawn: 'border-transparent bg-rose-50 text-rose-700 border border-rose-200',
        draft: 'border-dashed border-gray-400 bg-gray-50 text-gray-600',
        closed: 'border-solid border-gray-300 bg-gray-100 text-gray-600',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

