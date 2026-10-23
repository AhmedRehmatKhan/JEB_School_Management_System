import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser, can, isStaff } from '@/lib/auth/session';
import {
  listAcademicClasses,
  listAcademicSections,
  listAcademicSubjects,
  listTeachers,
} from '@/lib/data/academics';
import { getCurrentAcademicYear, getSchoolIdForUser } from '@/lib/data/reference';
import { listCampuses } from '@/lib/data/users';
import { PageHeader } from '@/components/ui/page-header';
import { AcademicsManager } from './academics-manager';

export const metadata: Metadata = {
  title: 'Academics',
};

export default async function AcademicsPage() {
  const user = await getSessionUser();
  if (!user) return null;

  if (!isStaff(user) || !can(user, 'academics.read')) {
    redirect('/dashboard');
  }

  const viewer = { userId: user.id, roles: user.roles };
  const schoolId = await getSchoolIdForUser(user.id);
  const year = await getCurrentAcademicYear(schoolId);

  const [classes, sections, subjects, teachers, campuses] = await Promise.all([
    listAcademicClasses(viewer),
    listAcademicSections(viewer),
    listAcademicSubjects(viewer),
    can(user, 'academics.manage') ? listTeachers(viewer) : Promise.resolve([]),
    listCampuses(schoolId),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Academics"
        title="Academics"
        description={`Classes, sections, and subjects for ${year?.name ?? 'the current year'}.`}
      />

      <AcademicsManager
        classes={classes}
        sections={sections}
        subjects={subjects}
        teachers={teachers}
        campuses={campuses}
        campusLocked={Boolean(user.campus)}
        canManage={can(user, 'academics.manage')}
        yearName={year?.name ?? null}
      />
    </div>
  );
}
