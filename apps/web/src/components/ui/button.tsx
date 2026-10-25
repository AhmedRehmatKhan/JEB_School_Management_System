import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

/*
 * Hallmark · component: button · genre: modern-minimal · theme: JEB crest (custom, locked)
 * states: default · hover · focus · active · disabled · loading
 *   (error/success are surfaced by field errors / confirmations, not button styling)
 * contrast: pass (paper-50 on royal-700 ≥ 7:1)
 */
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'inverse';
type ButtonSize = 'sm' | 'md' | 'lg';

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'cursor-pointer bg-royal-700 text-paper-50 shadow-[0_1px_2px_rgb(8_42_94/0.2),0_10px_24px_-14px_rgb(0_51_135/0.55),inset_0_1px_0_rgb(255_255_255/0.14)] hover:bg-royal-800 hover:shadow-[0_2px_6px_rgb(8_42_94/0.2),0_16px_32px_-16px_rgb(0_51_135/0.65),inset_0_1px_0_rgb(255_255_255/0.14)] hover:-translate-y-px active:translate-y-0 active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bright-600 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none disabled:ring-0 disabled:translate-y-0',
  secondary:
    'cursor-pointer border border-slate-200 bg-white text-slate-700 shadow-sm transition-[border-color,background-color,box-shadow] duration-150 hover:border-slate-300 hover:bg-slate-50 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bright-600 disabled:pointer-events-none disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400 disabled:shadow-none disabled:translate-y-0',
  ghost:
    'cursor-pointer text-royal-700 transition-colors hover:bg-royal-50 hover:text-royal-800 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bright-600 disabled:pointer-events-none disabled:cursor-not-allowed disabled:text-slate-400 disabled:translate-y-0',
  danger:
    'cursor-pointer bg-red-600 text-white shadow-sm hover:bg-red-700 hover:-translate-y-px active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-red-100 disabled:text-red-400 disabled:shadow-none disabled:translate-y-0',
  success:
    'cursor-pointer bg-brand-green-600 text-white shadow-sm hover:bg-brand-green-700 hover:-translate-y-px active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green-600 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-brand-green-100 disabled:text-brand-green-700 disabled:shadow-none disabled:translate-y-0',
  inverse:
    'cursor-pointer border border-white/15 bg-white/5 text-white/75 transition-[background-color,color] duration-150 hover:bg-white/10 hover:text-white active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bright-400 disabled:pointer-events-none disabled:cursor-not-allowed disabled:text-white/30 disabled:translate-y-0',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-[13px]',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-[15px]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className,
  type = 'button',
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner, sets aria-busy, and disables the control. */
  loading?: boolean;
}) {
  return (
    <button
      type={type}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={cn(
        'inline-flex select-none items-center justify-center gap-2 rounded-lg font-semibold tracking-tight transition-all duration-150 ease-out',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}
