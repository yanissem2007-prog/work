'use client';
import { forwardRef } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const cardVariants = cva('relative isolate overflow-hidden transition-colors duration-normal', {
  variants: {
    variant: {
      surface: 'bg-bg-elev border border-border shadow-sm',
      glass: 'glass',
      frost: 'glass-frost',
      outline: 'border border-border bg-transparent',
      gradient: 'bg-grad-mesh border border-border'
    },
    size: {
      sm: 'rounded-lg p-4',
      md: 'rounded-xl p-5',
      lg: 'rounded-2xl p-7',
      xl: 'rounded-2xl p-10'
    },
    interactive: {
      true: 'hover:border-border-strong cursor-pointer',
      false: ''
    }
  },
  defaultVariants: { variant: 'surface', size: 'md', interactive: false }
});

export interface CardProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof cardVariants> {}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant, size, interactive, ...props }, ref) => (
    <div ref={ref} className={cn(cardVariants({ variant, size, interactive }), className)} {...props} />
  )
);
Card.displayName = 'Card';

export const CardHeader = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('mb-4 flex flex-col gap-1.5', className)} {...p} />
);
export const CardTitle = ({ className, ...p }: React.HTMLAttributes<HTMLHeadingElement>) => (
  <h3 className={cn('font-display text-xl tracking-snug', className)} {...p} />
);
export const CardDescription = ({ className, ...p }: React.HTMLAttributes<HTMLParagraphElement>) => (
  <p className={cn('text-sm text-muted', className)} {...p} />
);
export const CardFooter = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('mt-5 flex items-center justify-between', className)} {...p} />
);
