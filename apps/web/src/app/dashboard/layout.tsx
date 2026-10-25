import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getSessionUser, can, isStaff } from '@/lib/auth/session';
import { MobileNav, SidebarNav, type NavItem } from '@/components/dashboard/sidebar-nav';
import { SignOutButton } from '@/components/sign-out-button';
import { Badge } from '@/components/ui/card';
import { BrandMark } from '@/components/brand-mark';
import { resolveCampusIdentity } from '@/lib/campus';

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();

  if (!user) {
    redirect('/login');
  }

  if (user.profile.status === 'suspended' || user.profile.status === 'archived') {
    redirect('/suspended');
  }

  if (user.profile.must_change_password) {
    redirect('/change-password');
  }

  const identity = resolveCampusIdentity(user.campus);

  const navItems: NavItem[] = [
    { href: '/dashboard', label: 'Overview', icon: 'dashboard' },
    { href: '/dashboard/profile', label: 'My profile', icon: 'profile' },
  ];

  if (isStaff(user) && can(user, 'students.read')) {
    navItems.push({ href: '/dashboard/students', label: 'Students', icon: 'students' });
  }

  if (isStaff(user) && can(user, 'academics.read')) {
    navItems.push({ href: '/dashboard/academics', label: 'Academics', icon: 'academics' });
  }

  if (isStaff(user) && can(user, 'attendance.student.read')) {
    navItems.push({ href: '/dashboard/attendance', label: 'Attendance', icon: 'attendance' });
  }

  if (isStaff(user) && can(user, 'fees.read')) {
    navItems.push({ href: '/dashboard/fees', label: 'Fees', icon: 'fees' });
  }

  if (isStaff(user) && can(user, 'payroll.read')) {
    navItems.push({ href: '/dashboard/payroll', label: 'Payroll', icon: 'payroll' });
  } else if (user.roles.includes('teacher')) {
    navItems.push({ href: '/dashboard/payroll', label: 'My payslips', icon: 'payroll' });
  }

  if (isStaff(user) && (can(user, 'assessments.create') || can(user, 'results.read'))) {
    navItems.push({ href: '/dashboard/assessments', label: 'Assessments', icon: 'assessments' });
  }

  if (isStaff(user) && can(user, 'learning.read')) {
    navItems.push({ href: '/dashboard/learning', label: 'Learning', icon: 'learning' });
  }

  if (can(user, 'groups.read')) {
    navItems.push({ href: '/dashboard/groups', label: 'Study groups', icon: 'groups' });
  }

  if (can(user, 'live.join')) {
    navItems.push({ href: '/dashboard/live', label: 'Live classes', icon: 'live' });
  }

  if (isStaff(user)) {
    navItems.push({
      href: '/dashboard/announcements',
      label: 'Announcements',
      icon: 'announcements',
    });
  }

  if (
    can(user, 'reports.academic') ||
    can(user, 'reports.financial') ||
    can(user, 'reports.attendance') ||
    can(user, 'reports.staff')
  ) {
    navItems.push({ href: '/dashboard/reports', label: 'Reports', icon: 'reports' });
  }

  if (can(user, 'recruitment.read')) {
    navItems.push({ href: '/dashboard/recruitment', label: 'Recruitment', icon: 'recruitment' });
  }

  if (can(user, 'users.read')) {
    navItems.push({ href: '/dashboard/users', label: 'Users', icon: 'users' });
  }

  if (can(user, 'audit.read')) {
    navItems.push({ href: '/dashboard/audit', label: 'Audit log', icon: 'audit' });
  }

  return (
    <div data-campus={identity.theme} className="campus-surface min-h-screen">
      <aside className="campus-sidebar fixed inset-y-0 left-0 z-30 hidden w-72 flex-col overflow-hidden border-r border-white/5 lg:flex motion-safe:animate-reveal">
        <span aria-hidden className="uniform-stripe absolute inset-x-0 top-0 z-10 h-1" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.055] [background-image:linear-gradient(rgb(255_255_255)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255)_1px,transparent_1px)] [background-size:28px_28px]"
        />
        <div className="relative px-5 pb-4 pt-7">
          <BrandMark tone="light" size="lg" identity={identity} />
          <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.055] px-3 py-2.5">
            <span className="flex shrink-0 flex-wrap gap-1" aria-hidden>
              {identity.audience !== 'girls' ? (
                <>
                  <span className="h-5 w-5 rounded-md bg-uniform-blue ring-1 ring-white/20" />
                  <span className="h-5 w-5 rounded-md bg-uniform-brown ring-1 ring-white/20" />
                </>
              ) : null}
              {identity.audience !== 'boys' ? (
                <>
                  <span className="h-5 w-5 rounded-md bg-uniform-rose ring-1 ring-white/20" />
                  <span className="h-5 w-5 rounded-md bg-uniform-white ring-1 ring-white/20" />
                </>
              ) : null}
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/75">
                Dress code
              </p>
              <p className="mt-0.5 truncate text-[10px] text-white/40">{identity.dressCode}</p>
            </div>
          </div>
        </div>
        <div className="mx-5 h-px bg-white/10" />
        <div className="relative min-h-0 flex-1 overflow-y-auto py-3">
          <SidebarNav items={navItems} />
        </div>
        <div className="relative shrink-0 border-t border-white/10 p-4">
          <SignOutButton variant="inverse" className="w-full" />
        </div>
      </aside>

      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-paper-100/85 shadow-[0_1px_0_rgb(255_255_255/0.6)_inset] backdrop-blur-xl motion-safe:animate-[reveal_0.45s_cubic-bezier(0.22,1,0.36,1)_0.06s_both]">
          <div className="flex h-[4rem] items-center justify-between gap-4 px-4 sm:px-6">
            <div className="lg:hidden">
              <BrandMark identity={identity} />
            </div>
            <div className="hidden items-center gap-3 lg:flex">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
                <Image
                  src="/brand/jeb-os-mark.png"
                  alt=""
                  width={28}
                  height={28}
                  className="h-7 w-7 object-contain"
                  aria-hidden
                />
              </span>
              <div className="flex items-center gap-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-royal-700">
                  {identity.label}
                </p>
                <span className="h-1 w-1 rounded-full bg-brass-500" aria-hidden />
                <p className="text-[11px] font-semibold text-slate-500">Academic console</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold leading-5 text-slate-900">
                  {user.profile.full_name}
                </p>
                <p className="font-ledger text-[11px] leading-4 text-slate-500">
                  @{user.profile.username}
                </p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-royal-700 font-display text-xs font-bold text-paper-50 shadow-[0_2px_8px_rgb(0_51_135/0.35)] ring-2 ring-white">
                {initials(user.profile.full_name)}
              </div>
              <div className="hidden flex-wrap items-center gap-1 md:flex">
                {user.roles.map((role) => (
                  <Badge
                    key={role}
                    tone={role === 'admin' ? 'royal' : role === 'student' ? 'green' : 'slate'}
                  >
                    {role}
                  </Badge>
                ))}
              </div>
              <SignOutButton variant="ghost" size="sm" className="min-h-11 lg:hidden" />
            </div>
          </div>
          <MobileNav items={navItems} />
        </header>

        <main className="scroll-slim mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-8 motion-safe:animate-[reveal_0.5s_cubic-bezier(0.22,1,0.36,1)_0.12s_both]">
          {children}
        </main>
      </div>
    </div>
  );
}
