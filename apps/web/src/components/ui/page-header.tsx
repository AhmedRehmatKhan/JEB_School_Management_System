import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/cn';
import { getSessionUser } from '@/lib/auth/session';
import { resolveCampusIdentity, type CampusIdentity } from '@/lib/campus';
import { SchoolScene, type SceneVariant } from '@/components/illustrations/school-scenes';

function pickArt(eyebrow: string | undefined, title: string): SceneVariant {
  const context = `${eyebrow ?? ''} ${title}`.toLowerCase();

  if (/fee|payroll|payslip|salary|audit|invoice/.test(context)) return 'ledger';
  if (/uniform|dress|profile/.test(context)) return 'uniform';
  if (
    /student|academic|attendance|assessment|learning|group|live|report|class|section|subject|result/.test(
      context
    )
  ) {
    return 'study';
  }

  return 'campus';
}

const artFocus: Record<SceneVariant, string> = {
  campus: '214 138 250 250',
  study: '300 174 210 210',
  uniform: '70 66 350 350',
  ledger: '112 88 270 270',
};

export async function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  meta,
  back,
  art,
  identity: identityOverride,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  meta?: React.ReactNode;
  back?: { href: string; label: string };
  art?: SceneVariant;
  identity?: CampusIdentity;
  className?: string;
}) {
  const user = identityOverride ? null : await getSessionUser();
  const identity = identityOverride ?? resolveCampusIdentity(user?.campus);
  const resolvedArt = art ?? pickArt(eyebrow, title);

  return (
    <header
      className={cn(
        'relative overflow-hidden rounded-[1.6rem] border border-slate-200/90 bg-white shadow-card motion-safe:animate-reveal',
        className
      )}
    >
      <span aria-hidden className="uniform-stripe absolute inset-x-0 top-0 z-20 h-1" />
      <div
        aria-hidden
        className="pointer-events-none absolute right-5 top-1/2 hidden -translate-y-1/2 motion-safe:animate-[reveal_0.5s_cubic-bezier(0.22,1,0.36,1)_0.15s_both] md:block"
      >
        <span className="absolute -right-2 -top-2 h-24 w-24 rotate-3 rounded-2xl border border-dashed border-bright-300/80" />
        <div className="relative h-24 w-24 rotate-1 overflow-hidden rounded-2xl border-4 border-white bg-bright-50 shadow-lift">
          <SchoolScene
            variant={resolvedArt}
            audience={identity.audience}
            viewBox={artFocus[resolvedArt]}
            preserveAspectRatio="xMidYMid slice"
            className="h-full w-full"
          />
        </div>
        <p className="mt-2 text-center text-[8px] font-bold uppercase tracking-[0.18em] text-slate-400">
          {identity.label}
        </p>
      </div>

      <div className="relative z-10 px-5 pb-5 pt-6 sm:px-6 sm:pb-6 sm:pt-7 md:pr-36">
        {back ? (
          <Link
            href={back.href}
            className="group mb-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-slate-500 transition-colors hover:text-royal-700"
          >
            <ArrowLeft
              className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5"
              aria-hidden
            />
            {back.label}
          </Link>
        ) : null}

        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="min-w-0">
            {eyebrow ? (
              <p className="eyebrow flex items-center gap-2 text-slate-500">
                <span className="h-1.5 w-1.5 rounded-full bg-bright-500" aria-hidden />
                {eyebrow}
              </p>
            ) : null}
            <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-2', eyebrow && 'mt-2')}>
              <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-[2.15rem] sm:leading-[1.08]">
                {title}
              </h1>
              {meta}
            </div>
            {description ? (
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>
            ) : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      </div>
    </header>
  );
}
