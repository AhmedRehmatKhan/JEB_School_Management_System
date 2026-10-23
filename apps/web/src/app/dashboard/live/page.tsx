import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser, can } from '@/lib/auth/session';
import { listLiveSessions } from '@/lib/data/live';
import {
  getCurrentAcademicYear,
  listSectionsForYear,
  listSubjects,
  type SectionOption,
  type SubjectOption,
} from '@/lib/data/reference';
import { PageHeader } from '@/components/ui/page-header';
import { LiveManager } from './live-manager';

export const metadata: Metadata = {
  title: 'Live classes',
};

export default async function LivePage() {
  const user = await getSessionUser();
  if (!user) return null;
  if (!can(user, 'live.join')) redirect('/dashboard');

  const viewer = { userId: user.id, roles: user.roles };
  const schoolId = user.profile.school_id;
  const canCreate = can(user, 'live.create');
  const year = canCreate ? await getCurrentAcademicYear(schoolId) : null;

  const [sessions, subjects, sections] = await Promise.all([
    listLiveSessions(viewer),
    canCreate ? listSubjects(schoolId) : Promise.resolve([] as SubjectOption[]),
    canCreate && year
      ? listSectionsForYear(schoolId, year.id, { campusId: user.campus?.id ?? null })
      : Promise.resolve([] as SectionOption[]),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Community"
        title="Live classes"
        description="Scheduled online lessons and their join links."
      />
      <LiveManager
        sessions={sessions}
        canCreate={canCreate}
        canManage={can(user, 'live.manage')}
        subjects={subjects}
        sections={sections}
      />
    </div>
  );
}
