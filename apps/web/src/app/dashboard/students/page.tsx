import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser, can, isStaff } from '@/lib/auth/session';
import { listStudents } from '@/lib/data/students';
import {
  getCurrentAcademicYear,
  getSchoolIdForUser,
  listClasses,
  listSectionsForYear,
} from '@/lib/data/reference';
import { STUDENT_STATUSES, type StudentStatus } from '@jeb/shared/constants';
import { PageHeader } from '@/components/ui/page-header';
import { StudentsManager } from './students-manager';

export const metadata: Metadata = {
  title: 'Students',
};

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    search?: string;
    status?: string;
    classId?: string;
    sectionId?: string;
  }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;

  if (!can(user, 'students.read') || !isStaff(user)) {
    redirect('/dashboard');
  }

  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1);
  const search = params.search?.trim() || undefined;
  const status =
    params.status && (STUDENT_STATUSES as readonly string[]).includes(params.status)
      ? (params.status as StudentStatus)
      : undefined;

  const schoolId = await getSchoolIdForUser(user.id);
  const year = await getCurrentAcademicYear(schoolId);

  const [result, classes, sections] = await Promise.all([
    listStudents({
      viewer: { userId: user.id, roles: user.roles },
      page,
      limit: 20,
      search,
      status,
      classId: params.classId || undefined,
      sectionId: params.sectionId || undefined,
    }),
    listClasses(schoolId),
    year
      ? listSectionsForYear(schoolId, year.id, { campusId: user.campus?.id ?? null })
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Academics"
        title="Students"
        description="Register students, manage enrollments, and open student records."
      />
      <StudentsManager
        initialData={result}
        classes={classes}
        sections={sections}
        yearName={year?.name ?? null}
        permissions={{
          create: can(user, 'students.create'),
          update: can(user, 'students.update'),
        }}
        filters={{
          search: params.search ?? '',
          status: params.status ?? '',
          classId: params.classId ?? '',
          sectionId: params.sectionId ?? '',
        }}
      />
    </div>
  );
}
