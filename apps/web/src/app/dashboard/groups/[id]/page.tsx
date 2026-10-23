import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { ApiError } from '@/lib/api/errors';
import { getSessionUser, can } from '@/lib/auth/session';
import { getGroupDetail, listMemberCandidates } from '@/lib/data/groups';
import {
  getCurrentAcademicYear,
  listSectionsForYear,
  listSubjects,
  type SectionOption,
  type SubjectOption,
} from '@/lib/data/reference';
import { PageHeader } from '@/components/ui/page-header';
import { GroupDetail } from './group-detail';

export const metadata: Metadata = {
  title: 'Study group',
};

export default async function GroupDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return null;
  if (!can(user, 'groups.read')) redirect('/dashboard');

  const viewer = { userId: user.id, roles: user.roles };

  let group;
  try {
    group = await getGroupDetail(id, viewer);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  const schoolId = user.profile.school_id;
  const year = group.canManage ? await getCurrentAcademicYear(schoolId) : null;

  const [candidates, subjects, sections] = await Promise.all([
    group.canManage ? listMemberCandidates(viewer) : Promise.resolve([]),
    group.canManage ? listSubjects(schoolId) : Promise.resolve([] as SubjectOption[]),
    group.canManage && year
      ? listSectionsForYear(schoolId, year.id, { campusId: user.campus?.id ?? null })
      : Promise.resolve([] as SectionOption[]),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Study group"
        title={group.name}
        description={
          [group.subjectName, group.sectionName].filter(Boolean).join(' · ') ||
          'School-wide study group'
        }
        back={{ href: '/dashboard/groups', label: 'All study groups' }}
      />
      <GroupDetail group={group} candidates={candidates} subjects={subjects} sections={sections} />
    </div>
  );
}
