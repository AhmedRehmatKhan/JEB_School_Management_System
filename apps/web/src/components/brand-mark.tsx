import Image from 'next/image';
import { cn } from '@/lib/cn';
import type { CampusIdentity } from '@/lib/campus';

type BrandMarkSize = 'sm' | 'default' | 'lg';

const sizeStyles: Record<
  BrandMarkSize,
  {
    tile: string;
    image: string;
    pixels: number;
    wordmark: string;
    tagline: string;
  }
> = {
  sm: {
    tile: 'h-9 w-9 rounded-lg',
    image: 'h-6 w-6',
    pixels: 36,
    wordmark: 'text-[15px]',
    tagline: 'mt-1 text-[8px]',
  },
  default: {
    tile: 'h-10 w-10 rounded-xl',
    image: 'h-8 w-8',
    pixels: 40,
    wordmark: 'text-[17px]',
    tagline: 'mt-1.5 text-[9px]',
  },
  lg: {
    tile: 'h-12 w-12 rounded-2xl',
    image: 'h-10 w-10',
    pixels: 48,
    wordmark: 'text-xl',
    tagline: 'mt-1.5 text-[10px]',
  },
};

export function BrandMark({
  className,
  tone = 'default',
  size = 'default',
  eager = false,
  identity,
}: {
  className?: string;
  tone?: 'default' | 'light';
  size?: BrandMarkSize;
  eager?: boolean;
  identity?: CampusIdentity;
}) {
  const light = tone === 'light';
  const styles = sizeStyles[size];

  return (
    <div className={cn('flex items-center gap-3', className)}>
      <span
        className={cn(
          'flex shrink-0 items-center justify-center overflow-hidden bg-white shadow-sm',
          styles.tile,
          light ? 'ring-1 ring-white/20' : 'ring-1 ring-slate-200'
        )}
      >
        <Image
          src="/brand/jeb-os-mark.png"
          alt="JEB OS"
          width={styles.pixels}
          height={styles.pixels}
          className={cn('object-contain', styles.image)}
          loading={eager ? 'eager' : 'lazy'}
        />
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'font-brand font-extrabold tracking-tight',
            styles.wordmark,
            light ? 'text-white' : 'text-royal-700'
          )}
        >
          JEB <span className={light ? 'text-bright-300' : 'text-bright-600'}>OS</span>
        </span>
        <span
          className={cn(
            'font-semibold uppercase tracking-[0.2em]',
            styles.tagline,
            light ? 'text-white/50' : 'text-slate-500'
          )}
        >
          {identity?.label ?? 'Boys Campus'}
        </span>
      </span>
    </div>
  );
}
