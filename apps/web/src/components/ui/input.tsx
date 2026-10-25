import { cn } from '@/lib/cn';

/*
 * Hallmark · component: input · genre: modern-minimal · theme: JEB crest (custom, locked)
 * states: default · focus · disabled · readOnly · user-invalid (styled by consumers)
 * contrast: pass (slate-900 on white ≥ 12:1)
 */
export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'block w-full cursor-text rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-[inset_0_1px_0_rgb(21_34_56_/_0.03),inset_0_0_0_1px_rgb(255_255_255/0.6)]',
        'placeholder:text-slate-400 transition-[border-color,box-shadow] duration-150',
        'hover:border-slate-400',
        'focus:border-bright-500 focus:shadow-[0_0_0_3px_rgb(4_137_225/0.12)] focus:outline-none',
        'read-only:cursor-default read-only:bg-slate-50',
        'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 disabled:placeholder:text-slate-300',
        className
      )}
      {...props}
    />
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn(
        'mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600',
        className
      )}
      {...props}
    />
  );
}

export function FieldError({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return <p className="mt-1 text-sm text-red-600">{children}</p>;
}
