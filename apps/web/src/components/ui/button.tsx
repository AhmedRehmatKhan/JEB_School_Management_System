import { cn } from '@/lib/cn';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'inverse';
type ButtonSize = 'sm' | 'md' | 'lg';

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-royal-700 text-paper-50 shadow-sm ring-1 ring-inset ring-white/10 hover:bg-royal-800 focus-visible:outline-royal-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none disabled:ring-0',
  secondary:
    'border border-slate-200 bg-white text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-royal-700 disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400 disabled:shadow-none',
  ghost: 'text-royal-700 hover:bg-royal-50 focus-visible:outline-royal-700 disabled:text-slate-400',
  danger:
    'bg-red-600 text-white shadow-sm hover:bg-red-700 focus-visible:outline-red-600 disabled:bg-red-100 disabled:text-red-400 disabled:shadow-none',
  success:
    'bg-brand-green-600 text-white shadow-sm hover:bg-brand-green-700 focus-visible:outline-brand-green-600 disabled:bg-brand-green-100 disabled:text-brand-green-700 disabled:shadow-none',
  inverse:
    'border border-white/15 bg-white/5 text-white/75 hover:bg-white/10 hover:text-white focus-visible:outline-white disabled:text-white/30',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-[13px]',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-[15px]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg font-semibold tracking-tight transition-all duration-150 active:translate-y-px',
        'disabled:cursor-not-allowed disabled:translate-y-0',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    />
  );
}
