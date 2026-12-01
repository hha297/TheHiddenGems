'use client';

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { iconLabelClass } from '@/components/ui/icon-label';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  cn(
    iconLabelClass,
    'min-h-[44px] cursor-pointer gap-2 rounded-[var(--radius-sm)] text-sm font-semibold transition',
    'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
    'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
  ),
  {
    variants: {
      variant: {
        primary:
          'bg-[var(--color-primary)] px-4 text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]',
        secondary:
          'bg-[var(--color-surface-soft)] px-4 text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)]',
        ghost:
          'px-3 text-[var(--color-body)] hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-primary)]',
        outline:
          'border border-[var(--color-border)] bg-[var(--color-surface)] px-4 text-[var(--color-ink)] hover:border-[var(--color-border-strong)]',
      },
      size: {
        default: 'px-4',
        sm: 'min-h-9 px-3 text-xs',
        icon: 'h-11 w-11 min-h-[44px] px-0 [&_svg]:size-4',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'default',
    },
  },
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  };

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return <Comp className={cn(buttonVariants({ variant, size }), className)} ref={ref} {...props} />;
  },
);
Button.displayName = 'Button';
