import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from './cn';

/** shadcn-style Button, restyled to the Hi-Five system (no default shadcn look). */
export const buttonVariants = cva(
  'relative inline-flex min-h-11 select-none items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 text-[15px] font-semibold tracking-[0.01em] transition-[background-color,color,transform,box-shadow] duration-[var(--duration-base)] ease-[var(--ease-out-soft)] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent active:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-busy:cursor-progress data-[loading=true]:cursor-progress',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-paper hover:bg-primary-deep',
        accent: 'bg-accent text-paper hover:bg-accent-deep',
        outline: 'border-[1.5px] border-primary/70 text-primary hover:bg-primary hover:text-paper',
        ghost: 'text-primary hover:bg-primary/8',
        light: 'bg-paper text-primary hover:bg-cream',
      },
      size: { md: '', lg: 'min-h-13 px-8 text-base', sm: 'min-h-11 px-4 text-sm' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean; loading?: boolean;
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, loading, children, disabled, ...p }, ref) => {
  const C = asChild ? Slot : 'button';
  return (
    <C ref={ref} className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} data-loading={loading || undefined} aria-busy={loading || undefined} {...p}>
      {children}
    </C>
  );
});
Button.displayName = 'Button';
