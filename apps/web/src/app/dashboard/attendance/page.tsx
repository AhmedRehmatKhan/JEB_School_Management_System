import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser, can, isStaff } from '@/lib/auth/session';
import { getSectionRoster, listAttendanceSections } from '@/lib/data/attendance';
import { PageHeader } from '@/components/ui/page-header';
import { AttendanceSheet } from './attendance-sheet';

export const metadata: Metadata = {
  title: 'Attendance',
};

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ sectionId?: string; date?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;

  if (!isStaff(user) || !can(user, 'attendance.student.read')) {
    redirect('/dashboard');
  }

  const params = await searchParams;
  const viewer = { userId: user.id, roles: user.roles };
  const { year, sections } = await listAttendanceSections(viewer);

  const date = params.date ?? new Date().toISOString().slice(0, 10);
  const sectionId = sections.some((section) => section.id === params.sectionId)
    ? (params.sectionId as string)
    : null;

  const roster = sectionId ? await getSectionRoster(sectionId, date, viewer) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Academics"
        title="Attendance"
        description="Mark daily attendance for a section and review what was recorded."
      />
      <AttendanceSheet
        key={`${sectionId ?? 'none'}-${date}`}
        sections={sections}
        yearName={year?.name ?? null}
        selectedSectionId={sectionId}
        date={date}
        roster={roster}
        canRecord={can(user, 'attendance.student.record')}
      />
    </div>
  );
}
