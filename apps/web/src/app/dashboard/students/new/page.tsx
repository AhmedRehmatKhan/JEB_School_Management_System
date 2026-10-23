import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser, can } from '@/lib/auth/session';
import {
  getCurrentAcademicYear,
  getSchoolIdForUser,
  listClasses,
  listSectionsForYear,
} from '@/lib/data/reference';
import { listCampuses } from '@/lib/data/users';
import { PageHeader } from '@/components/ui/page-header';
import { StudentCreateForm } from './student-create-form';

export const metadata: Metadata = {
  title: 'Register student',
};

export default async function NewStudentPage() {
  const user = await getSessionUser();
  if (!user) return null;

  if (!can(user, 'students.create')) {
    redirect('/dashboard/students');
  }

  const schoolId = await getSchoolIdForUser(user.id);
  const year = await getCurrentAcademicYear(schoolId);

  const [classes, sections, campuses] = await Promise.all([
    listClasses(schoolId),
    year
      ? listSectionsForYear(schoolId, year.id, { campusId: user.campus?.id ?? null })
      : Promise.resolve([]),
    listCampuses(schoolId),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Academics"
        title="Register a new student"
        description="Student codes are generated automatically unless you provide one."
        back={{ href: '/dashboard/students', label: 'Back to students' }}
      />
      <StudentCreateForm
        classes={classes}
        sections={sections}
        yearName={year?.name ?? null}
        yearId={year?.id ?? null}
        canCreateAccount={can(user, 'users.create')}
        campuses={campuses}
        campusLocked={Boolean(user.campus)}
      />
    </div>
  );
}
