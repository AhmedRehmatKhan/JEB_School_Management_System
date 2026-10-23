import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser, can, isStaff } from '@/lib/auth/session';
import { listLearningResources } from '@/lib/data/learning';
import { getSchoolIdForUser, listClasses, listSubjects } from '@/lib/data/reference';
import { PageHeader } from '@/components/ui/page-header';
import { LearningManager } from './learning-manager';

export const metadata: Metadata = {
  title: 'Learning',
};

export default async function LearningPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string; subjectId?: string; search?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;

  if (!isStaff(user) || !can(user, 'learning.read')) {
    redirect('/dashboard');
  }

  const params = await searchParams;
  const viewer = { userId: user.id, roles: user.roles };
  const schoolId = await getSchoolIdForUser(user.id);

  const [rows, classes, subjects] = await Promise.all([
    listLearningResources(viewer, {
      classId: params.classId || undefined,
      subjectId: params.subjectId || undefined,
      search: params.search?.trim() || undefined,
    }),
    listClasses(schoolId),
    listSubjects(schoolId),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Academics"
        title="Learning resources"
        description="Videos, notes, and documents published to classes for the current academic year."
      />

      <LearningManager
        rows={rows}
        classes={classes}
        subjects={subjects}
        canPublish={can(user, 'learning.publish')}
        filters={{
          classId: params.classId ?? '',
          subjectId: params.subjectId ?? '',
          search: params.search ?? '',
        }}
      />
    </div>
  );
}
