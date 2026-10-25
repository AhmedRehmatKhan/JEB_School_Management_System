import { cn } from '@/lib/cn';

/*
 * Hallmark · component: card · genre: modern-minimal · theme: JEB crest (custom, locked)
 * states: default · interactive-hover · interactive-focus · entrance(reveal, motion-safe)
 */
export function Card({
  className,
  interactive = false,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  /** Adds a hover lift + finer border for clickable cards. */
  interactive?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card motion-safe:animate-reveal',
        interactive &&
          'cursor-pointer transition-[transform,box-shadow,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-bright-200 hover:shadow-lift focus-visible:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bright-600',
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({
  title,
  description,
  eyebrow,
  action,
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow text-slate-500">{eyebrow}</p> : null}
        <h2
          className={cn(
            'font-display text-xl font-semibold tracking-[-0.01em] text-slate-900',
            eyebrow && 'mt-1'
          )}
        >
          {title}
        </h2>
        {description ? (
          <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export type BadgeTone = 'royal' | 'green' | 'amber' | 'red' | 'slate';

const badgeTones: Record<BadgeTone, string> = {
  royal: 'bg-royal-50 text-royal-700 ring-royal-200',
  green: 'bg-brand-green-50 text-brand-green-700 ring-brand-green-200',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  slate: 'bg-slate-100 text-slate-600 ring-slate-200',
};

export function Badge({
  tone = 'slate',
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn(
        'inline-flex cursor-default items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] ring-1 ring-inset',
        badgeTones[tone],
        className
      )}
      {...props}
    />
  );
}
