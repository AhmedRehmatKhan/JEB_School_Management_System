'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Banknote,
  BookOpen,
  Briefcase,
  ClipboardCheck,
  ClipboardList,
  LayoutDashboard,
  Megaphone,
  MessagesSquare,
  School,
  ScrollText,
  UserCircle,
  Users,
  UsersRound,
  Video,
  Wallet,
} from 'lucide-react';
import { cn } from '@/lib/cn';

export interface NavItem {
  href: string;
  label: string;
  icon:
    | 'dashboard'
    | 'profile'
    | 'users'
    | 'students'
    | 'academics'
    | 'attendance'
    | 'fees'
    | 'payroll'
    | 'assessments'
    | 'learning'
    | 'announcements'
    | 'reports'
    | 'recruitment'
    | 'groups'
    | 'live'
    | 'audit';
}

const icons = {
  dashboard: LayoutDashboard,
  profile: UserCircle,
  users: Users,
  students: UsersRound,
  academics: School,
  attendance: ClipboardCheck,
  fees: Wallet,
  payroll: Banknote,
  assessments: ClipboardList,
  learning: BookOpen,
  announcements: Megaphone,
  reports: BarChart3,
  recruitment: Briefcase,
  groups: MessagesSquare,
  live: Video,
  audit: ScrollText,
} as const;

const sectionByIcon: Record<NavItem['icon'], string> = {
  dashboard: 'Workspace',
  profile: 'Workspace',
  students: 'Academics',
  academics: 'Academics',
  attendance: 'Academics',
  assessments: 'Academics',
  learning: 'Academics',
  fees: 'Operations',
  payroll: 'Operations',
  recruitment: 'Operations',
  announcements: 'Community',
  reports: 'Community',
  groups: 'Community',
  live: 'Community',
  users: 'Administration',
  audit: 'Administration',
};

function isActive(pathname: string, href: string): boolean {
  if (href === '/dashboard') return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  const sections: Array<{ title: string; items: NavItem[] }> = [];
  for (const item of items) {
    const title = sectionByIcon[item.icon];
    const existing = sections.find((section) => section.title === title);
    if (existing) existing.items.push(item);
    else sections.push({ title, items: [item] });
  }

  return (
    <nav className="flex flex-col px-3">
      {sections.map((section, index) => (
        <div key={section.title} className="flex flex-col">
          <p
            className={cn(
              'flex items-center gap-2 px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/35',
              index === 0 ? 'pt-1' : 'pt-5'
            )}
          >
            {section.title}
            <span
              aria-hidden
              className="ml-1 h-px flex-1 bg-[linear-gradient(90deg,rgb(255_255_255/0.12),transparent)]"
            />
          </p>
          <div className="flex flex-col gap-0.5">
            {section.items.map((item) => {
              const Icon = icons[item.icon];
              const active = isActive(pathname, item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-[background-color,color,transform] duration-150',
                    active
                      ? 'bg-white text-royal-800 shadow-[0_10px_28px_-14px_rgb(0_0_0/0.6)]'
                      : 'text-white/60 hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bright-400 active:translate-y-px'
                  )}
                >
                  {active ? (
                    <span className="absolute inset-y-2 left-0 w-1 rounded-full bg-brand-green-500" />
                  ) : null}
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0 transition-[color,transform] duration-150 group-hover:translate-x-0.5',
                      active ? 'text-bright-600' : 'text-white/35 group-hover:text-white/70'
                    )}
                    aria-hidden
                  />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

export function MobileNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    const update = () => {
      const max = nav.scrollWidth - nav.clientWidth;
      setEdges({ start: nav.scrollLeft <= 2, end: nav.scrollLeft >= max - 2 });
    };

    update();
    nav.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);

    return () => {
      nav.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  useEffect(() => {
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !active) return;

    const navRect = nav.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    const edge = 48;
    const leftBound = nav.scrollLeft > 0 ? edge : 12;

    if (activeRect.left >= navRect.left + leftBound && activeRect.right <= navRect.right - edge) {
      return;
    }

    const target =
      activeRect.left < navRect.left + leftBound
        ? nav.scrollLeft + activeRect.left - navRect.left - edge
        : nav.scrollLeft + activeRect.right - navRect.right + edge;

    nav.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  }, [pathname]);

  return (
    <div className="relative lg:hidden">
      <nav
        ref={navRef}
        aria-label="Primary"
        className="flex items-center gap-1 overflow-x-auto px-3 pb-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => {
          const Icon = icons[item.icon];
          const active = isActive(pathname, item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition-colors',
                active
                  ? 'bg-royal-700 text-paper-50'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              )}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-y-0 left-0 z-10 w-14 bg-gradient-to-r from-paper-100 from-55% to-transparent transition-opacity duration-200',
          edges.start && 'opacity-0'
        )}
      />
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-paper-100 from-40% via-paper-100/70 to-transparent transition-opacity duration-200',
          edges.end && 'opacity-0'
        )}
      />
    </div>
  );
}
