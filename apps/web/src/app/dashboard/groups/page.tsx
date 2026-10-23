import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser, can } from '@/lib/auth/session';
import { listGroups } from '@/lib/data/groups';
import {
  getCurrentAcademicYear,
  listSectionsForYear,
  listSubjects,
  type SectionOption,
  type SubjectOption,
} from '@/lib/data/reference';
import { PageHeader } from '@/components/ui/page-header';
import { GroupsManager } from './groups-manager';

export const metadata: Metadata = {
  title: 'Study groups',
};

export default async function GroupsPage() {
  const user = await getSessionUser();
  if (!user) return null;
  if (!can(user, 'groups.read')) redirect('/dashboard');

  const viewer = { userId: user.id, roles: user.roles };
  const schoolId = user.profile.school_id;
  const year = await getCurrentAcademicYear(schoolId);

  const [groups, subjects, sections] = await Promise.all([
    listGroups(viewer),
    can(user, 'groups.create') ? listSubjects(schoolId) : Promise.resolve([] as SubjectOption[]),
    can(user, 'groups.create') && year
      ? listSectionsForYear(schoolId, year.id, { campusId: user.campus?.id ?? null })
      : Promise.resolve([] as SectionOption[]),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Community"
        title="Study groups"
        description="Class discussions and study circles for your school."
      />
      <GroupsManager
        groups={groups}
        canCreate={can(user, 'groups.create')}
        subjects={subjects}
        sections={sections}
      />
    </div>
  );
}
